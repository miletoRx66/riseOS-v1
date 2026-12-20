import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Ban, Hand, Pencil, Send } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTituloPagina } from "../context/TituloPaginaContext";
import { Pagina, Painel } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { Skeleton } from "../components/common/Loading";
import { EmptyState } from "../components/common/EmptyState";
import { AvatarIniciais } from "../components/common/AvatarIniciais";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import {
  atualizarSolicitacao, comentar, listarAtendentes, listarComentarios, listarEventos, mensagemErro, obterSolicitacao,
  type AlteracaoSolicitacao, type ComentarioSolicitacao, type EventoSolicitacao, type SolicitacaoDB,
} from "../../lib/services/solicitacoes";
import {
  CATEGORIA_SOLICITACAO, PRIORIDADE_SOLICITACAO, STATUS_SOLICITACAO,
  descreverEvento, estaFinalizada, formatarDataCurta, podeEditarTexto, precisaResolucao, proximasSituacoes, solicitacaoAtrasada,
  type CategoriaSolicitacao, type PrioridadeSolicitacao, type StatusSolicitacao,
} from "../../lib/solicitacoes";
import { hojeISO } from "../../lib/indicadoresTarefas";

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function SolicitacaoDetail() {
  const { id = "" } = useParams();
  const { usuario, podeEditar } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sol, setSol] = useState<SolicitacaoDB | null>(null);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [comentarios, setComentarios] = useState<ComentarioSolicitacao[]>([]);
  const [eventos, setEventos] = useState<EventoSolicitacao[]>([]);
  const [atendentes, setAtendentes] = useState<{ id: string; nome: string }[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  // Atendimento
  const [novoStatus, setNovoStatus] = useState<StatusSolicitacao | "">("");
  const [resolucao, setResolucao] = useState("");
  // Edição do texto
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState({ titulo: "", descricao: "", categoria: "outro" as CategoriaSolicitacao });
  // Comentário
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);

  useTituloPagina(sol ? `#${sol.numero} · ${sol.titulo}` : null);

  const recarregarHistorico = (sid: string) =>
    Promise.all([listarComentarios(sid), listarEventos(sid)]).then(([c, e]) => {
      setComentarios(c);
      setEventos(e);
    });

  useEffect(() => {
    setCarregando(true);
    Promise.all([obterSolicitacao(id), getDepartamentos(), listarComentarios(id), listarEventos(id)])
      .then(([s, d, c, e]) => {
        setSol(s);
        setDepartamentos(d);
        setComentarios(c);
        setEventos(e);
        setErro(null);
      })
      .catch((e) => setErro(mensagemErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  const atende = !!sol && podeEditar(sol.departamento_destino);
  const souSolicitante = !!sol && sol.solicitante_id === usuario?.id;
  const papel = { atende, solicitante: souSolicitante };

  useEffect(() => {
    if (sol && atende) listarAtendentes(sol.departamento_destino).then(setAtendentes).catch(() => setAtendentes([]));
  }, [sol?.departamento_destino, atende]);

  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (x: string | null) => (x ? m.get(x) ?? x : "—");
  }, [departamentos]);

  const nomePessoa = (pid: string | null) => {
    if (!pid) return "ninguém";
    if (pid === usuario?.id) return "você";
    return atendentes.find((a) => a.id === pid)?.nome
      ?? (sol?.responsavel?.id === pid ? sol.responsavel.nome : undefined)
      ?? (sol?.solicitante?.id === pid ? sol.solicitante.nome : undefined)
      ?? "outra pessoa";
  };

  const aplicar = async (mudancas: AlteracaoSolicitacao, msg: string) => {
    if (!sol) return;
    setSalvando(true);
    try {
      const atualizada = await atualizarSolicitacao(sol.id, mudancas);
      if (!atualizada) {
        toast.success(`${msg}. Ela saiu da sua lista porque você não acompanha a nova área.`);
        navigate("/solicitacoes");
        return true;
      }
      setSol(atualizada);
      await recarregarHistorico(sol.id);
      toast.success(msg);
      return true;
    } catch (e) {
      toast.error(mensagemErro(e));
      return false;
    } finally {
      setSalvando(false);
    }
  };

  if (carregando) {
    return (
      <Pagina estreita>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </Pagina>
    );
  }
  if (erro || !sol) {
    return (
      <Pagina estreita>
        {erro ? (
          <Alert tone="error" title="Não foi possível abrir a solicitação.">{erro}</Alert>
        ) : (
          <EmptyState title="Solicitação não encontrada" description="Ela não existe ou você não tem acesso a ela." />
        )}
      </Pagina>
    );
  }

  const st = STATUS_SOLICITACAO[sol.status];
  const pr = PRIORIDADE_SOLICITACAO[sol.prioridade];
  const atrasada = solicitacaoAtrasada(sol, hojeISO());
  const opcoesStatus = proximasSituacoes(sol.status, papel);
  const editavel = podeEditarTexto(sol.status, papel);

  const mudarStatus = async () => {
    if (!novoStatus) return;
    if (precisaResolucao(novoStatus) && !resolucao.trim()) {
      toast.error("Escreva a resolução antes de concluir ou recusar.");
      return;
    }
    const ok = await aplicar(
      { status: novoStatus, ...(precisaResolucao(novoStatus) ? { resolucao: resolucao.trim() } : {}) },
      `Situação: ${STATUS_SOLICITACAO[novoStatus].rotulo}`,
    );
    if (ok) {
      setNovoStatus("");
      setResolucao("");
    }
  };

  const enviarComentario = async () => {
    if (!texto.trim()) return;
    setEnviando(true);
    try {
      const c = await comentar(sol.id, texto);
      setComentarios((l) => [...l, c]);
      setTexto("");
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Pagina>
      {/* Cabeçalho */}
      <header className="flex flex-col gap-3 pt-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="num text-rise-fg-3 text-[13px]">#{sol.numero}</span>
          <Badge variant={st.tom}>{st.rotulo}</Badge>
          <Badge variant={pr.tom}>Prioridade {pr.rotulo.toLowerCase()}</Badge>
          {atrasada && <Badge variant="error">Atrasada</Badge>}
        </div>
        <h1 className="m-0 text-rise-fg font-medium text-[24px] leading-[30px] sm:text-[30px] sm:leading-[36px] tracking-[-0.02em]">
          {sol.titulo}
        </h1>
        <p className="m-0 text-rise-fg-2 text-[14px]">
          {souSolicitante ? "Você pediu" : `${sol.solicitante?.nome ?? "Alguém"} pediu`}
          {sol.departamento_origem && ` (${nomeArea(sol.departamento_origem)})`} para{" "}
          <span className="text-rise-fg font-medium">{nomeArea(sol.departamento_destino)}</span> em {dataHora(sol.criado_em)}
        </p>
      </header>

      <div className="grid gap-5 sm:gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Coluna principal */}
        <div className="flex flex-col gap-5 sm:gap-6 min-w-0">
          <Painel
            titulo="Detalhes"
            descricao={CATEGORIA_SOLICITACAO[sol.categoria]}
            acoes={
              editavel && !editando ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRascunho({ titulo: sol.titulo, descricao: sol.descricao, categoria: sol.categoria });
                    setEditando(true);
                  }}
                >
                  <Pencil size={14} /> Editar
                </Button>
              ) : undefined
            }
          >
            {editando ? (
              <div className="flex flex-col gap-4">
                <Input label="Título" maxLength={160} value={rascunho.titulo} onChange={(e) => setRascunho((r) => ({ ...r, titulo: e.target.value }))} />
                <Select
                  label="Tipo"
                  value={rascunho.categoria}
                  onChange={(e) => setRascunho((r) => ({ ...r, categoria: e.target.value as CategoriaSolicitacao }))}
                  options={Object.entries(CATEGORIA_SOLICITACAO).map(([value, label]) => ({ value, label }))}
                />
                <TextArea label="Detalhes" rows={6} maxLength={5000} value={rascunho.descricao} onChange={(e) => setRascunho((r) => ({ ...r, descricao: e.target.value }))} />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditando(false)} disabled={salvando}>Cancelar</Button>
                  <Button
                    size="sm"
                    loading={salvando}
                    disabled={rascunho.titulo.trim().length < 3}
                    onClick={async () => {
                      const ok = await aplicar(
                        { titulo: rascunho.titulo.trim(), descricao: rascunho.descricao.trim(), categoria: rascunho.categoria },
                        "Solicitação atualizada",
                      );
                      if (ok) setEditando(false);
                    }}
                  >
                    Salvar
                  </Button>
                </div>
              </div>
            ) : sol.descricao ? (
              <p className="text-rise-fg text-[14px] leading-relaxed whitespace-pre-wrap break-words">{sol.descricao}</p>
            ) : (
              <p className="text-rise-fg-3 text-[14px]">Sem detalhes.</p>
            )}
          </Painel>

          {sol.resolucao && (
            <Alert tone={sol.status === "recusada" ? "error" : "success"} title={sol.status === "recusada" ? "Motivo da recusa" : "Resolução"}>
              <p className="whitespace-pre-wrap">{sol.resolucao}</p>
            </Alert>
          )}

          <Painel titulo="Conversa" descricao="Quem pediu e o responsável recebem um aviso a cada comentário">
            {comentarios.length === 0 ? (
              <p className="text-rise-fg-3 text-[13px] mb-4">Nenhum comentário ainda.</p>
            ) : (
              <ul className="flex flex-col gap-4 mb-5">
                {comentarios.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <AvatarIniciais nome={c.autor?.nome} tamanho="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px]">
                        <span className="text-rise-fg font-semibold">{c.autor_id === usuario?.id ? "Você" : c.autor?.nome ?? "—"}</span>
                        <span className="text-rise-fg-3 ml-2">{dataHora(c.criado_em)}</span>
                      </p>
                      <p className="text-rise-fg text-[14px] leading-relaxed whitespace-pre-wrap break-words mt-0.5">{c.conteudo}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-2">
              <TextArea
                aria-label="Escrever comentário"
                rows={3}
                maxLength={4000}
                placeholder={sol.status === "aguardando" && souSolicitante ? "Responda o que a área pediu…" : "Escreva um comentário…"}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) enviarComentario();
                }}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-rise-fg-3 text-[12px] max-sm:hidden">Ctrl + Enter para enviar</span>
                <Button size="sm" onClick={enviarComentario} loading={enviando} disabled={!texto.trim()}>
                  <Send size={14} /> Comentar
                </Button>
              </div>
            </div>
          </Painel>
        </div>

        {/* Lateral */}
        <div className="flex flex-col gap-5 sm:gap-6 min-w-0">
          {atende ? (
            <Painel titulo="Atendimento">
              <div className="flex flex-col gap-4">
                {opcoesStatus.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <Select
                      label="Mudar situação"
                      value={novoStatus}
                      onChange={(e) => setNovoStatus(e.target.value as StatusSolicitacao | "")}
                      options={[
                        { value: "", label: `Atual: ${st.rotulo}` },
                        ...opcoesStatus.map((s) => ({ value: s, label: STATUS_SOLICITACAO[s].rotulo })),
                      ]}
                    />
                    {novoStatus && precisaResolucao(novoStatus) && (
                      <TextArea
                        label={novoStatus === "recusada" ? "Motivo da recusa" : "Resolução"}
                        required
                        rows={3}
                        maxLength={2000}
                        placeholder={novoStatus === "recusada" ? "Explique por que não será atendida" : "O que foi feito"}
                        value={resolucao}
                        onChange={(e) => setResolucao(e.target.value)}
                      />
                    )}
                    {novoStatus === "aguardando" && (
                      <p className="text-rise-fg-3 text-[12px]">Use quando precisar de algo de quem pediu. Deixe um comentário dizendo o quê.</p>
                    )}
                    {novoStatus && (
                      <Button size="sm" onClick={mudarStatus} loading={salvando}>
                        Salvar situação
                      </Button>
                    )}
                  </div>
                )}

                {!estaFinalizada(sol.status) && (
                  <>
                    <div className="flex flex-col gap-2">
                      <Select
                        label="Responsável"
                        value={sol.responsavel_id ?? ""}
                        disabled={salvando}
                        onChange={(e) =>
                          aplicar({ responsavel_id: e.target.value || null }, e.target.value ? "Responsável definido" : "Responsável removido")
                        }
                        options={[
                          { value: "", label: "Ninguém ainda" },
                          ...atendentes.map((a) => ({ value: a.id, label: a.id === usuario?.id ? `${a.nome} (você)` : a.nome })),
                          ...(sol.responsavel && !atendentes.some((a) => a.id === sol.responsavel_id)
                            ? [{ value: sol.responsavel.id, label: sol.responsavel.nome }]
                            : []),
                        ]}
                      />
                      {sol.responsavel_id !== usuario?.id && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={salvando}
                          onClick={() =>
                            aplicar(
                              { responsavel_id: usuario?.id ?? null, ...(sol.status === "aberta" ? { status: "em_andamento" as const } : {}) },
                              "Você assumiu a solicitação",
                            )
                          }
                        >
                          <Hand size={14} /> Assumir
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        label="Prioridade"
                        value={sol.prioridade}
                        disabled={salvando}
                        onChange={(e) => aplicar({ prioridade: e.target.value as PrioridadeSolicitacao }, "Prioridade atualizada")}
                        options={Object.entries(PRIORIDADE_SOLICITACAO).map(([value, p]) => ({ value, label: p.rotulo }))}
                      />
                      <Input
                        label="Prazo"
                        type="date"
                        value={sol.prazo ?? ""}
                        disabled={salvando}
                        onChange={(e) => aplicar({ prazo: e.target.value || null }, e.target.value ? "Prazo atualizado" : "Prazo removido")}
                      />
                    </div>

                    <Select
                      label="Transferir para outra área"
                      value={sol.departamento_destino}
                      disabled={salvando}
                      onChange={(e) => {
                        const destino = e.target.value;
                        if (destino === sol.departamento_destino) return;
                        if (!window.confirm(`Transferir a solicitação para ${nomeArea(destino)}? A nova área recebe um aviso.`)) return;
                        aplicar({ departamento_destino: destino }, `Transferida para ${nomeArea(destino)}`);
                      }}
                      options={departamentos.map((d) => ({ value: d.id, label: d.nome }))}
                    />
                  </>
                )}
              </div>
            </Painel>
          ) : (
            <Painel titulo="Atendimento">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[13px]">
                <dt className="text-rise-fg-3">Responsável</dt>
                <dd className="text-rise-fg">{sol.responsavel?.nome ?? "Ninguém ainda"}</dd>
                <dt className="text-rise-fg-3">Prazo</dt>
                <dd className={atrasada ? "text-neg" : "text-rise-fg"}>{sol.prazo ? formatarDataCurta(sol.prazo) : "Sem prazo"}</dd>
                <dt className="text-rise-fg-3">Atualizada</dt>
                <dd className="text-rise-fg">{dataHora(sol.atualizado_em)}</dd>
              </dl>
              {souSolicitante && opcoesStatus.includes("cancelada") && (
                <Button
                  variant="danger"
                  size="sm"
                  className="mt-5 w-full"
                  loading={salvando}
                  onClick={() => {
                    if (window.confirm("Cancelar esta solicitação? A área deixa de atendê-la.")) {
                      aplicar({ status: "cancelada" }, "Solicitação cancelada");
                    }
                  }}
                >
                  <Ban size={14} /> Cancelar solicitação
                </Button>
              )}
            </Painel>
          )}

          <Painel titulo="Histórico">
            {eventos.length === 0 ? (
              <p className="text-rise-fg-3 text-[13px]">Sem registros.</p>
            ) : (
              <ol className="relative flex flex-col gap-4 before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-rise-line">
                {eventos.map((ev) => (
                  <li key={ev.id} className="relative pl-6 text-[13px]">
                    <span className="absolute left-0 top-1.5 size-[11px] rounded-full bg-rise-surface border-2 border-rise-line-3" aria-hidden />
                    <p className="text-rise-fg-2">
                      <span className="text-rise-fg font-medium">{ev.autor_id === usuario?.id ? "Você" : ev.autor?.nome ?? "Sistema"}</span>{" "}
                      {descreverEvento(ev, { pessoa: nomePessoa, area: nomeArea })}
                    </p>
                    <p className="text-rise-fg-3 text-[12px] mt-0.5">{dataHora(ev.criado_em)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Painel>
        </div>
      </div>
    </Pagina>
  );
}
