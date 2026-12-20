import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTituloPagina } from "../context/TituloPaginaContext";
import { Pagina, CabecalhoPagina, Painel } from "../components/common/Pagina";
import { Button } from "../components/common/Button";
import { Alert } from "../components/common/Alert";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { Skeleton } from "../components/common/Loading";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import {
  atualizarFormulario, criarFormulario, mensagemErroFormulario, obterFormulario, type DadosFormulario,
} from "../../lib/services/formularios";
import {
  MAX_CAMPOS, TIPOS_CAMPO, normalizarCampos, novoCampo, novoIdCampo, validarCampos,
  type Campo, type TipoCampo,
} from "../../lib/formularios";

const VAZIO: DadosFormulario = {
  departamento_id: "",
  titulo: "",
  descricao: "",
  campos: [],
  status: "rascunho",
  publico: false,
  pedir_identificacao: true,
  avisar_respostas: true,
};

function Interruptor({ ligado, onChange, rotulo, descricao }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string; descricao?: string }) {
  return (
    <label className="flex items-start justify-between gap-4 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-rise-fg text-[14px] font-medium">{rotulo}</span>
        {descricao && <span className="block text-rise-fg-3 text-[12px] mt-0.5">{descricao}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        onClick={() => onChange(!ligado)}
        className={`relative w-[38px] h-[22px] rounded-full flex-shrink-0 transition-colors ${ligado ? "bg-inverse" : "bg-rise-line-3"}`}
      >
        <span
          className={`absolute top-[3px] left-[3px] size-4 rounded-full transition-transform ${
            ligado ? "translate-x-4 bg-on-inverse" : "bg-rise-fg-3"
          }`}
        />
        <span className="sr-only">{rotulo}</span>
      </button>
    </label>
  );
}

export default function FormularioEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const editando = !!id;
  const navigate = useNavigate();
  const { usuario, podeEditar } = useAuth();
  const toast = useToast();
  const [dados, setDados] = useState<DadosFormulario>(VAZIO);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [totalRespostas, setTotalRespostas] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useTituloPagina(editando ? dados.titulo || "Formulário" : "Novo formulário");

  useEffect(() => {
    Promise.all([getDepartamentos(), editando ? obterFormulario(id!) : Promise.resolve(null)])
      .then(([d, f]) => {
        setDepartamentos(d);
        if (f) {
          const { departamento_id, titulo, descricao, campos, status, publico, pedir_identificacao, avisar_respostas } = f;
          setDados({ departamento_id, titulo, descricao, campos, status, publico, pedir_identificacao, avisar_respostas });
          setTotalRespostas(f.total_respostas);
        } else if (editando) {
          setErro("Formulário não encontrado ou sem acesso.");
        } else {
          const sugerida = params.get("area") ?? usuario?.departamento ?? "";
          const editaveis = d.filter((x) => podeEditar(x.id));
          const area = editaveis.some((x) => x.id === sugerida) ? sugerida : editaveis[0]?.id ?? "";
          setDados((v) => ({ ...v, departamento_id: area, campos: [novoCampo("texto_curto", [])] }));
        }
      })
      .catch((e) => setErro(mensagemErroFormulario(e)))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const editaveis = useMemo(() => departamentos.filter((d) => podeEditar(d.id)), [departamentos, podeEditar]);
  const set = <K extends keyof DadosFormulario>(k: K, v: DadosFormulario[K]) => setDados((d) => ({ ...d, [k]: v }));
  const setCampo = (i: number, mud: Partial<Campo>) =>
    setDados((d) => ({ ...d, campos: d.campos.map((c, j) => (j === i ? { ...c, ...mud } : c)) }));
  const ids = dados.campos.map((c) => c.id);

  const mover = (i: number, dir: -1 | 1) =>
    setDados((d) => {
      const c = [...d.campos];
      const j = i + dir;
      if (j < 0 || j >= c.length) return d;
      [c[i], c[j]] = [c[j], c[i]];
      return { ...d, campos: c };
    });

  const salvar = async (status?: DadosFormulario["status"]) => {
    const campos = normalizarCampos(dados.campos);
    const final = { ...dados, titulo: dados.titulo.trim(), descricao: dados.descricao.trim(), campos, status: status ?? dados.status };
    if (final.titulo.length < 3) return toast.error("Dê um título com pelo menos 3 caracteres.");
    if (!final.departamento_id) return toast.error("Escolha a área do formulário.");
    const e = validarCampos(campos);
    if (e) return toast.error(e);
    if (final.status === "aberto" && campos.length === 0) return toast.error("Adicione pelo menos uma pergunta.");

    setSalvando(true);
    try {
      if (editando) {
        const f = await atualizarFormulario(id!, final);
        toast.success(status === "aberto" ? "Formulário aberto para respostas" : "Formulário salvo");
        navigate(f ? `/formularios/${id}` : "/formularios");
      } else {
        const f = await criarFormulario(final);
        toast.success(final.status === "aberto" ? "Formulário criado e aberto para respostas" : "Rascunho criado");
        navigate(`/formularios/${f.id}`);
      }
    } catch (err) {
      toast.error(mensagemErroFormulario(err));
      setSalvando(false);
    }
  };

  if (carregando) {
    return (
      <Pagina estreita>
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </Pagina>
    );
  }
  if (erro) {
    return (
      <Pagina estreita>
        <Alert tone="error">{erro}</Alert>
      </Pagina>
    );
  }
  if (!editaveis.length) {
    return (
      <Pagina estreita>
        <Alert tone="warning" title="Você não pode criar formulários">
          Formulários são criados por admins e por gestores ou membros de um departamento.
        </Alert>
      </Pagina>
    );
  }

  return (
    <Pagina estreita>
      <CabecalhoPagina
        titulo={editando ? "Editar formulário" : "Novo formulário"}
        descricao={
          editando && totalRespostas > 0
            ? `Este formulário já tem ${totalRespostas} ${totalRespostas === 1 ? "resposta" : "respostas"}. Mudanças nas perguntas valem para as próximas.`
            : "Monte as perguntas e escolha quem pode responder."
        }
        acoes={
          <>
            <Button variant="secondary" onClick={() => navigate(editando ? `/formularios/${id}` : "/formularios")} disabled={salvando}>
              Cancelar
            </Button>
            <Button variant={dados.status === "aberto" ? "primary" : "secondary"} onClick={() => salvar()} loading={salvando}>
              Salvar
            </Button>
            {dados.status !== "aberto" && (
              <Button onClick={() => salvar("aberto")} disabled={salvando}>
                Salvar e abrir
              </Button>
            )}
          </>
        }
      />

      <Painel titulo="Sobre o formulário">
        <div className="flex flex-col gap-4">
          <Input label="Título" required maxLength={160} value={dados.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: Cadastro de parceiro" />
          <TextArea
            label="Descrição (aparece no topo)"
            rows={3}
            maxLength={2000}
            value={dados.descricao}
            onChange={(e) => set("descricao", e.target.value)}
            placeholder="Para que serve e quanto tempo leva para responder."
          />
          <Select
            label="Área responsável"
            value={dados.departamento_id}
            onChange={(e) => set("departamento_id", e.target.value)}
            options={[
              ...(dados.departamento_id && !editaveis.some((d) => d.id === dados.departamento_id)
                ? [{ value: dados.departamento_id, label: departamentos.find((d) => d.id === dados.departamento_id)?.nome ?? dados.departamento_id }]
                : []),
              ...editaveis.map((d) => ({ value: d.id, label: d.nome })),
            ]}
            helperText="Quem tem acesso a essa área vê as respostas."
          />
        </div>
      </Painel>

      <Painel titulo="Perguntas" descricao={`${dados.campos.length} de ${MAX_CAMPOS}`}>
        <ol className="flex flex-col gap-3">
          {dados.campos.map((c, i) => (
            <li key={c.id} className="rounded-[12px] border border-rise-line-3 bg-rise-bg p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="num text-rise-fg-3 text-[13px] w-6">{i + 1}.</span>
                <select
                  aria-label={`Tipo da pergunta ${i + 1}`}
                  value={c.tipo}
                  onChange={(e) => {
                    const tipo = e.target.value as TipoCampo;
                    setCampo(i, {
                      tipo,
                      opcoes: TIPOS_CAMPO[tipo].temOpcoes ? (c.opcoes?.length ? c.opcoes : ["Opção 1", "Opção 2"]) : undefined,
                    });
                  }}
                  className="h-8 rounded-[8px] bg-rise-surface border border-rise-line-3 px-2 text-[13px] text-rise-fg"
                >
                  {(Object.keys(TIPOS_CAMPO) as TipoCampo[]).map((t) => (
                    <option key={t} value={t}>{TIPOS_CAMPO[t].rotulo}</option>
                  ))}
                </select>
                <div className="flex-1" />
                {[
                  { ic: <ArrowUp size={15} />, rot: "Subir", fn: () => mover(i, -1), off: i === 0 },
                  { ic: <ArrowDown size={15} />, rot: "Descer", fn: () => mover(i, 1), off: i === dados.campos.length - 1 },
                  {
                    ic: <Copy size={15} />, rot: "Duplicar", off: dados.campos.length >= MAX_CAMPOS,
                    fn: () => setDados((d) => {
                      const novo = { ...c, id: novoIdCampo(d.campos.map((x) => x.id)), opcoes: c.opcoes ? [...c.opcoes] : undefined };
                      const campos = [...d.campos];
                      campos.splice(i + 1, 0, novo);
                      return { ...d, campos };
                    }),
                  },
                  { ic: <Trash2 size={15} />, rot: "Remover", fn: () => setDados((d) => ({ ...d, campos: d.campos.filter((_, j) => j !== i) })), off: false },
                ].map((b) => (
                  <button
                    key={b.rot}
                    type="button"
                    title={b.rot}
                    aria-label={`${b.rot} pergunta ${i + 1}`}
                    disabled={b.off}
                    onClick={b.fn}
                    className="size-8 grid place-items-center rounded-[8px] text-rise-fg-3 hover:text-rise-fg hover:bg-rise-hover disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    {b.ic}
                  </button>
                ))}
              </div>

              <Input aria-label={`Texto da pergunta ${i + 1}`} placeholder="Escreva a pergunta" maxLength={200} value={c.rotulo} onChange={(e) => setCampo(i, { rotulo: e.target.value })} />
              <Input aria-label={`Ajuda da pergunta ${i + 1}`} placeholder="Texto de ajuda (opcional)" maxLength={300} value={c.ajuda ?? ""} onChange={(e) => setCampo(i, { ajuda: e.target.value })} />

              {TIPOS_CAMPO[c.tipo].temOpcoes && (
                <div className="flex flex-col gap-2 pl-1">
                  {(c.opcoes ?? []).map((o, k) => (
                    <div key={k} className="flex items-center gap-2">
                      <span className={`size-3.5 flex-shrink-0 border border-rise-fg-4 ${c.tipo === "escolha" ? "rounded-full" : "rounded-[3px]"}`} aria-hidden />
                      <input
                        aria-label={`Opção ${k + 1} da pergunta ${i + 1}`}
                        value={o}
                        maxLength={120}
                        onChange={(e) => setCampo(i, { opcoes: (c.opcoes ?? []).map((x, m) => (m === k ? e.target.value : x)) })}
                        className="flex-1 h-9 bg-rise-surface border border-rise-line-3 rounded-[8px] px-3 text-[13px] text-rise-fg focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/25"
                      />
                      <button
                        type="button"
                        aria-label={`Remover opção ${k + 1}`}
                        disabled={(c.opcoes ?? []).length <= 1}
                        onClick={() => setCampo(i, { opcoes: (c.opcoes ?? []).filter((_, m) => m !== k) })}
                        className="size-8 grid place-items-center rounded-[8px] text-rise-fg-3 hover:text-rise-fg hover:bg-rise-hover disabled:opacity-30"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {(c.opcoes ?? []).length < 30 && (
                    <button
                      type="button"
                      onClick={() => setCampo(i, { opcoes: [...(c.opcoes ?? []), `Opção ${(c.opcoes ?? []).length + 1}`] })}
                      className="self-start text-brand text-[13px] font-semibold hover:underline"
                    >
                      + Adicionar opção
                    </button>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 text-[13px] text-rise-fg-2 cursor-pointer self-start">
                <input type="checkbox" className="size-4" checked={c.obrigatorio} onChange={(e) => setCampo(i, { obrigatorio: e.target.checked })} />
                Obrigatória
              </label>
            </li>
          ))}
        </ol>

        {dados.campos.length < MAX_CAMPOS && (
          <div className="flex flex-wrap gap-2 mt-4">
            {(Object.keys(TIPOS_CAMPO) as TipoCampo[]).map((t) => (
              <Button key={t} size="sm" variant="secondary" onClick={() => set("campos", [...dados.campos, novoCampo(t, ids)])}>
                <Plus size={14} /> {TIPOS_CAMPO[t].rotulo}
              </Button>
            ))}
          </div>
        )}
      </Painel>

      <Painel titulo="Quem responde">
        <div className="flex flex-col gap-5">
          <Interruptor
            ligado={dados.publico}
            onChange={(v) => set("publico", v)}
            rotulo="Aceitar respostas pelo link público"
            descricao="Pessoas sem conta no RiseOS respondem por um link. Quem tem conta sempre pode responder pelo app."
          />
          {dados.publico && (
            <Interruptor
              ligado={dados.pedir_identificacao}
              onChange={(v) => set("pedir_identificacao", v)}
              rotulo="Pedir nome e e-mail no link público"
              descricao="Desligado, as respostas externas podem ser anônimas."
            />
          )}
          <Interruptor
            ligado={dados.avisar_respostas}
            onChange={(v) => set("avisar_respostas", v)}
            rotulo="Me avisar a cada nova resposta"
            descricao="O aviso vai para quem criou o formulário."
          />
        </div>
      </Painel>
    </Pagina>
  );
}
