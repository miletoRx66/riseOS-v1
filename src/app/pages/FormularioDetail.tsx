import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Check, CheckCircle2, Copy, Download, ExternalLink, Lock, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTituloPagina } from "../context/TituloPaginaContext";
import { Pagina, Painel, Abas } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { Skeleton } from "../components/common/Loading";
import { EmptyState } from "../components/common/EmptyState";
import { CamposResposta } from "../components/formularios/CamposResposta";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import {
  atualizarFormulario, excluirFormulario, listarRespostas, mensagemErroFormulario, minhasRespostas, obterFormulario,
  responderFormulario, type FormularioDB, type RespostaDB,
} from "../../lib/services/formularios";
import {
  STATUS_FORMULARIO, formatarResposta, linkPublico, nomeArquivoCsv, respostasParaCsv, validarRespostas,
  type Respostas,
} from "../../lib/formularios";
import { hojeISO } from "../../lib/indicadoresTarefas";

type Aba = "responder" | "respostas" | "compartilhar";

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function FormularioDetail() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { usuario, podeEditar } = useAuth();
  const toast = useToast();
  const [frm, setFrm] = useState<FormularioDB | null>(null);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [respostas, setRespostas] = useState<RespostaDB[]>([]);
  const [minhas, setMinhas] = useState<RespostaDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [valores, setValores] = useState<Respostas>({});
  const [errosCampos, setErrosCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useTituloPagina(frm?.titulo);

  const edita = !!frm && podeEditar(frm.departamento_id);
  const abasDisponiveis: Aba[] = [
    ...(frm?.status === "aberto" ? (["responder"] as Aba[]) : []),
    ...(edita ? (["respostas", "compartilhar"] as Aba[]) : []),
  ];
  const pedida = params.get("aba") as Aba | null;
  const aba: Aba | undefined = pedida && abasDisponiveis.includes(pedida) ? pedida : abasDisponiveis[0];
  const trocarAba = (a: Aba) => setParams((p) => { p.set("aba", a); return p; }, { replace: true });

  useEffect(() => {
    setCarregando(true);
    Promise.all([obterFormulario(id), getDepartamentos()])
      .then(async ([f, d]) => {
        setFrm(f);
        setDepartamentos(d);
        setErro(null);
        if (f && usuario) {
          const [todas, minhasR] = await Promise.all([
            podeEditar(f.departamento_id) ? listarRespostas(f.id) : Promise.resolve([]),
            minhasRespostas(f.id, usuario.id),
          ]);
          setRespostas(todas);
          setMinhas(minhasR);
        }
      })
      .catch((e) => setErro(mensagemErroFormulario(e)))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, usuario?.id]);

  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (x: string) => m.get(x) ?? x;
  }, [departamentos]);

  if (carregando) {
    return (
      <Pagina>
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64" />
      </Pagina>
    );
  }
  if (erro || !frm) {
    return (
      <Pagina estreita>
        {erro ? <Alert tone="error">{erro}</Alert> : <EmptyState title="Formulário não encontrado" description="Ele não existe, foi excluído ou você não tem acesso." />}
      </Pagina>
    );
  }

  const st = STATUS_FORMULARIO[frm.status];
  const link = linkPublico(window.location.origin, frm.codigo);

  const mudarStatus = async (status: FormularioDB["status"], msg: string) => {
    setSalvando(true);
    try {
      const f = await atualizarFormulario(frm.id, { status });
      if (f) setFrm(f);
      toast.success(msg);
    } catch (e) {
      toast.error(mensagemErroFormulario(e));
    } finally {
      setSalvando(false);
    }
  };

  const enviar = async () => {
    const e = validarRespostas(frm.campos, valores);
    setErrosCampos(e);
    if (Object.keys(e).length) {
      toast.error("Confira as perguntas destacadas.");
      document.getElementById(`campo-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    try {
      await responderFormulario(frm.id, valores);
      setEnviado(true);
      setValores({});
      if (usuario) setMinhas(await minhasRespostas(frm.id, usuario.id));
      if (edita) setRespostas(await listarRespostas(frm.id));
      setFrm((f) => (f ? { ...f, total_respostas: f.total_respostas + 1 } : f));
    } catch (err) {
      toast.error(mensagemErroFormulario(err));
    } finally {
      setEnviando(false);
    }
  };

  const exportar = () => {
    const csv = respostasParaCsv(frm.campos, [...respostas].reverse());
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivoCsv(frm.titulo, hojeISO());
    a.click();
    URL.revokeObjectURL(url);
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  };

  return (
    <Pagina>
      <header className="flex items-start gap-3 flex-wrap pt-2">
        <div className="flex-1 min-w-[240px] flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={st.tom}>{st.rotulo}</Badge>
            {frm.publico && <Badge variant="info">Link público</Badge>}
            <span className="text-rise-fg-3 text-[13px]">{nomeArea(frm.departamento_id)}</span>
          </div>
          <h1 className="m-0 text-rise-fg font-medium text-[24px] leading-[30px] sm:text-[30px] sm:leading-[36px] tracking-[-0.02em]">{frm.titulo}</h1>
          {frm.descricao && <p className="m-0 text-rise-fg-2 text-[14px] whitespace-pre-wrap max-w-3xl">{frm.descricao}</p>}
        </div>
        {edita && (
          <div className="flex gap-2 flex-wrap max-sm:w-full">
            <Button variant="secondary" onClick={() => navigate(`/formularios/${frm.id}/editar`)}>
              <Pencil size={15} /> Editar
            </Button>
            {frm.status === "aberto" ? (
              <Button variant="secondary" loading={salvando} onClick={() => mudarStatus("encerrado", "Formulário encerrado")}>
                <Lock size={15} /> Encerrar
              </Button>
            ) : (
              <Button loading={salvando} onClick={() => mudarStatus("aberto", "Formulário aberto para respostas")}>
                {frm.status === "encerrado" ? "Reabrir" : "Abrir para respostas"}
              </Button>
            )}
          </div>
        )}
      </header>

      {abasDisponiveis.length > 1 && (
        <Abas<Aba>
          valor={aba ?? "responder"}
          onChange={trocarAba}
          abas={abasDisponiveis.map((a) => ({
            valor: a,
            label: a === "responder" ? "Responder" : a === "respostas" ? "Respostas" : "Compartilhar",
            contador: a === "respostas" ? frm.total_respostas : undefined,
          }))}
        />
      )}

      {!aba && (
        <EmptyState
          title={frm.status === "rascunho" ? "Este formulário ainda é um rascunho" : "Este formulário está encerrado"}
          description="Ele não está recebendo respostas."
        />
      )}

      {aba === "responder" && (
        <div className="max-w-[720px] w-full flex flex-col gap-5">
          {minhas.length > 0 && !enviado && (
            <Alert tone="info">Você já respondeu este formulário em {dataHora(minhas[0].criado_em)}. Pode enviar outra resposta se precisar.</Alert>
          )}
          {enviado ? (
            <Painel>
              <div className="flex flex-col items-center text-center gap-3 py-6">
                <CheckCircle2 size={36} className="text-pos" />
                <p className="text-rise-fg text-[16px] font-semibold">Resposta enviada</p>
                <p className="text-rise-fg-3 text-[13px]">Obrigado! A área {nomeArea(frm.departamento_id)} já pode ver sua resposta.</p>
                <Button variant="secondary" size="sm" onClick={() => setEnviado(false)}>Enviar outra resposta</Button>
              </div>
            </Painel>
          ) : (
            <Painel>
              <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="flex flex-col gap-6" noValidate>
                <CamposResposta
                  campos={frm.campos}
                  valores={valores}
                  erros={errosCampos}
                  desabilitado={enviando}
                  onChange={(cid, v) => {
                    setValores((x) => ({ ...x, [cid]: v }));
                    if (errosCampos[cid]) setErrosCampos((x) => { const y = { ...x }; delete y[cid]; return y; });
                  }}
                />
                <div className="flex justify-end pt-2 border-t border-rise-line">
                  <Button type="submit" loading={enviando} className="mt-4">Enviar resposta</Button>
                </div>
              </form>
            </Painel>
          )}
        </div>
      )}

      {aba === "respostas" && (
        <Painel
          flush
          titulo={`${respostas.length} ${respostas.length === 1 ? "resposta" : "respostas"}`}
          descricao={frm.ultima_resposta_em ? `Última em ${dataHora(frm.ultima_resposta_em)}` : undefined}
          acoes={
            <Button size="sm" variant="secondary" onClick={exportar} disabled={!respostas.length}>
              <Download size={14} /> Exportar CSV
            </Button>
          }
        >
          {respostas.length === 0 ? (
            <div className="px-5 pb-5">
              <EmptyState compact title="Nenhuma resposta ainda" description={frm.status === "aberto" ? "Compartilhe o formulário para começar a receber." : undefined} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabela" style={{ minWidth: `${Math.max(720, 220 + frm.campos.length * 180)}px` }}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Quem</th>
                    {frm.campos.map((c) => (
                      <th key={c.id} className="max-w-[240px] truncate" title={c.rotulo}>{c.rotulo}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {respostas.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-rise-fg-2">{dataHora(r.criado_em)}</td>
                      <td className="font-sans">
                        <span className="block text-rise-fg">{r.nome ?? "Anônimo"}</span>
                        <span className="block text-rise-fg-3 text-[12px]">
                          {r.origem === "publico" ? r.email ?? "Link público" : "RiseOS"}
                        </span>
                      </td>
                      {frm.campos.map((c) => (
                        <td key={c.id} className="font-sans max-w-[280px]">
                          <span className="line-clamp-3 break-words" title={formatarResposta(c, r.respostas[c.id])}>
                            {formatarResposta(c, r.respostas[c.id]) || <span className="text-rise-fg-4">—</span>}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Painel>
      )}

      {aba === "compartilhar" && (
        <div className="max-w-[720px] w-full flex flex-col gap-5">
          <Painel titulo="Dentro do RiseOS" descricao="Quem tem conta encontra o formulário em Formulários enquanto ele estiver aberto.">
            <p className="text-rise-fg-2 text-[13px]">
              Situação atual: <span className="text-rise-fg font-medium">{st.rotulo}</span>
            </p>
          </Painel>

          <Painel titulo="Link público" descricao="Para pessoas de fora (clientes, parceiros, candidatos). Não exige login.">
            {!frm.publico ? (
              <div className="flex flex-col gap-3 items-start">
                <p className="text-rise-fg-2 text-[13px]">O link público está desligado.</p>
                <Button
                  size="sm"
                  loading={salvando}
                  onClick={async () => {
                    setSalvando(true);
                    try {
                      const f = await atualizarFormulario(frm.id, { publico: true });
                      if (f) setFrm(f);
                      toast.success("Link público ligado");
                    } catch (e) {
                      toast.error(mensagemErroFormulario(e));
                    } finally {
                      setSalvando(false);
                    }
                  }}
                >
                  Ligar link público
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={link}
                    aria-label="Link público do formulário"
                    onFocus={(e) => e.target.select()}
                    className="flex-1 min-w-0 h-10 bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 text-rise-fg text-[13px] font-data"
                  />
                  <Button variant="secondary" onClick={copiar} aria-label="Copiar link">
                    {copiado ? <Check size={15} /> : <Copy size={15} />}
                    <span className="max-sm:hidden">{copiado ? "Copiado" : "Copiar"}</span>
                  </Button>
                </div>
                <div className="flex gap-3 flex-wrap items-center">
                  <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand text-[13px] font-semibold hover:underline">
                    <ExternalLink size={14} /> Abrir como visitante
                  </a>
                  <button
                    type="button"
                    disabled={salvando}
                    className="text-rise-fg-3 hover:text-neg text-[13px] font-semibold"
                    onClick={async () => {
                      if (!window.confirm("Desligar o link público? Quem tiver o link não conseguirá mais responder.")) return;
                      setSalvando(true);
                      try {
                        const f = await atualizarFormulario(frm.id, { publico: false });
                        if (f) setFrm(f);
                        toast.success("Link público desligado");
                      } catch (e) {
                        toast.error(mensagemErroFormulario(e));
                      } finally {
                        setSalvando(false);
                      }
                    }}
                  >
                    Desligar link
                  </button>
                </div>
                {frm.status !== "aberto" && (
                  <Alert tone="warning">O link só funciona enquanto o formulário estiver aberto para respostas.</Alert>
                )}
                <p className="text-rise-fg-3 text-[12px]">
                  {frm.pedir_identificacao ? "Pede nome e e-mail de quem responde." : "Aceita respostas anônimas."} Limite de 10 respostas por hora por pessoa.
                </p>
              </div>
            )}
          </Painel>

          {frm.total_respostas === 0 && (
            <Painel titulo="Excluir formulário" descricao="Só é possível enquanto não houver respostas.">
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  if (!window.confirm(`Excluir "${frm.titulo}"? Isso não pode ser desfeito.`)) return;
                  try {
                    await excluirFormulario(frm.id);
                    toast.success("Formulário excluído");
                    navigate("/formularios");
                  } catch (e) {
                    toast.error(mensagemErroFormulario(e));
                  }
                }}
              >
                <Trash2 size={14} /> Excluir
              </Button>
            </Painel>
          )}
        </div>
      )}
    </Pagina>
  );
}
