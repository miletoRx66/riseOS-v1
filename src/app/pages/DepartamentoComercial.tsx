import { tint } from "../../lib/cor";
import { SolicitacoesDepartamento } from "../components/solicitacoes/SolicitacoesDepartamento";
import { useState, useEffect, useRef } from "react";
import { paraData } from "../../lib/format";
import {
  getClientes, criarCliente, atualizarCliente,
  getOperacoes, criarOperacao, atualizarOperacao,
  getComentarios, criarComentario, fmtValor,
  getNotasCliente, criarNotaCliente,
  CATEGORIA_ASSESSOR, OP_STATUS_CONFIG, OP_FLOW,
  type CRMCliente, type CRMOperacao, type CRMComentario, type CRMClienteNota,
  type CategoriaAssessor, type CRMOpStatus,
} from "../../lib/services/crm";
import { TRILHA_CONFIG, type Trilha, type TipoInteracao } from "../../lib/services/pipeline";
import { FeedInteracoes } from "../components/comercial/FeedInteracoes";
import { formatBRL } from "../../lib/format";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { useAuth } from "../context/AuthContext";
import { useSearchParams } from "react-router";
import {
  Users, TrendingUp, Plus, X,
  Loader2, Phone, Mail, Landmark, Coins, Network,
  ChevronRight, Calendar, Tag, MessageCircle, Send,
  PauseCircle, XCircle, PlayCircle, AlertTriangle, Eye,
} from "lucide-react";
import PipelineParceiros from "./PipelineParceiros";

// ── Helpers ───────────────────────────────────────────────────────────────────

const CLIENTE_STATUS = {
  lead:        { label: "Lead",        color: "var(--rise-info)" },
  prospecto:   { label: "Prospecto",   color: "var(--rise-warn)" },
  qualificado: { label: "Qualificado", color: "var(--rise-brand)" },
  ativo:       { label: "Ativo",       color: "var(--rise-pos)" },
  inativo:     { label: "Inativo",     color: "var(--rise-fg-3)"    },
};

const PRIORIDADE_COLOR = { baixa: "var(--rise-info)", media: "var(--rise-warn)", alta: "var(--rise-neg)" };

function opVE(op: CRMOperacao): number {
  return Number(op.valor_estruturado ?? op.valor) || 0;
}
function opVD(op: CRMOperacao): number {
  return Number(op.valor_distribuido) || 0;
}

function isFollowupVencido(date: string | null): boolean {
  if (!date) return false;
  return new Date(date) < new Date(new Date().toDateString());
}

// ── DistributionProgress ──────────────────────────────────────────────────────

function DistributionProgress({
  estruturado, distribuido, size = "sm",
}: {
  estruturado: number;
  distribuido: number;
  size?: "sm" | "lg";
}) {
  if (estruturado <= 0) return null;
  const pct = Math.min(Math.round((distribuido / estruturado) * 100), 100);
  const color = pct >= 100 ? "var(--rise-pos)" : pct >= 50 ? "var(--rise-brand)" : "var(--rise-warn)";

  if (size === "lg") {
    return (
      <div className="bg-rise-surface rounded-xl p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-rise-fg-3 text-[12px]">Distribuição</span>
          <span className="text-[13px] font-semibold" style={{ color }}>{pct}%</span>
        </div>
        <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden mb-2">
          <div className="h-full rounded-full transition-colors duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
        <div className="flex justify-between text-[11px]">
          <span style={{ color }}>{formatBRL(distribuido)}</span>
          <span className="text-rise-fg-4">meta: {formatBRL(estruturado)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-[10px] text-rise-fg-4">Distribuição</span>
        <span className="text-[10px] font-semibold" style={{ color }}>{pct}%</span>
      </div>
      <div className="w-full h-1.5 bg-rise-raised rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-colors" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <div className="flex justify-between mt-0.5">
        <span className="text-[9px] text-rise-fg-4">{fmtValor(distribuido)}</span>
        <span className="text-[9px] text-rise-fg-4">/ {fmtValor(estruturado)}</span>
      </div>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function DepartamentoComercial() {
  const { usuario, podeEditar } = useAuth();
  const podeEditarComercial = !!usuario?.isAdmin || podeEditar("comercial");
  // ?trilha=fidc_like&visao=distribuicao (links vindos da conversão de leads)
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Trilha>(() => {
    const t = params.get("trilha");
    return t === "assessores" || t === "fidc_like" || t === "infraestrutura" ? t : "infraestrutura";
  });
  // Aba Assessores: carteira de assessores (CRM) ou pipeline de distribuição
  const [visaoAssessores, setVisaoAssessores] = useState<"carteira" | "distribuicao">(
    () => (params.get("visao") === "distribuicao" ? "distribuicao" : "carteira"),
  );

  const [clientes, setClientes]     = useState<CRMCliente[]>([]);
  const [operacoes, setOperacoes]   = useState<CRMOperacao[]>([]);
  const [usuarios, setUsuarios]     = useState<UsuarioDB[]>([]);
  const [loading, setLoading]       = useState(true);

  const [categoriaAtiva, setCategoriaAtiva] = useState<"todos" | "sem" | CategoriaAssessor>("todos");
  const [filtroStatus, setFiltroStatus]   = useState("todos");

  const [modalCliente, setModalCliente]     = useState(false);
  const [modalOp, setModalOp]               = useState(false);
  const [detalheCliente, setDetalheCliente] = useState<CRMCliente | null>(null);
  const [detalheOp, setDetalheOp]           = useState<CRMOperacao | null>(null);
  const [salvando, setSalvando]             = useState(false);

  // drag-and-drop clientes (kanban)
  const draggingClienteRef                         = useRef<string | null>(null);
  const [draggingClienteId, setDraggingClienteId] = useState<string | null>(null);
  const [dragOverClienteStatus, setDragOverClienteStatus] = useState<string | null>(null);

  // comentários
  const [comentarios, setComentarios]           = useState<CRMComentario[]>([]);
  const [novoComentario, setNovoComentario]     = useState("");
  const [enviandoComentario, setEnviandoComentario] = useState(false);

  // feed de relacionamento do assessor
  const [notasCliente, setNotasCliente] = useState<CRMClienteNota[]>([]);

  const [formCliente, setFormCliente] = useState({
    nome: "", email: "", telefone: "", empresa: "",
    tipo: "pj" as CRMCliente["tipo"],
    categoria_assessor: "" as CategoriaAssessor | "",
    status: "lead" as CRMCliente["status"],
    responsavel_id: "", originador_id: "",
    persona: [] as string[],
    prioridade: "media" as CRMCliente["prioridade"],
    prazo: "", notas: "",
  });

  const [formOp, setFormOp] = useState({
    titulo: "", tipo: "", cliente_id: "",
    status: "em_estruturacao" as CRMOpStatus,
    responsavel_id: "", originador_id: "",
    valor_estruturado: "", valor_distribuido: "",
    data_inicio: "", proximo_followup: "",
    prioridade: "media" as CRMOperacao["prioridade"],
    prazo: "", descricao: "",
  });

  useEffect(() => {
    Promise.all([getClientes(), getOperacoes(), getUsuarios()])
      .then(([c, o, u]) => { setClientes(c); setOperacoes(o); setUsuarios(u); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const reloadAll = () =>
    Promise.all([getClientes(), getOperacoes()])
      .then(([c, o]) => { setClientes(c); setOperacoes(o); })
      .catch(console.error);

  useEffect(() => {
    if (!detalheOp) { setComentarios([]); return; }
    getComentarios(detalheOp.id).then(setComentarios).catch(console.error);
  }, [detalheOp?.id]);

  useEffect(() => {
    if (!detalheCliente) { setNotasCliente([]); return; }
    getNotasCliente(detalheCliente.id).then(setNotasCliente).catch(console.error);
  }, [detalheCliente?.id]);

  async function handleEnviarNota(conteudo: string, tipo: TipoInteracao) {
    if (!detalheCliente || !usuario) return;
    const nova = await criarNotaCliente(detalheCliente.id, usuario.id, conteudo, tipo);
    setNotasCliente((prev) => [...prev, nova]);
  }

  async function handleCategoria(cliente: CRMCliente, categoria: CategoriaAssessor | null) {
    setClientes((prev) => prev.map((c) => c.id === cliente.id ? { ...c, categoria_assessor: categoria } : c));
    setDetalheCliente((d) => d?.id === cliente.id ? { ...d, categoria_assessor: categoria } : d);
    try {
      await atualizarCliente(cliente.id, { categoria_assessor: categoria });
    } catch (err) {
      console.error(err);
      setClientes((prev) => prev.map((c) => c.id === cliente.id ? { ...c, categoria_assessor: cliente.categoria_assessor } : c));
      setDetalheCliente((d) => d?.id === cliente.id ? { ...d, categoria_assessor: cliente.categoria_assessor } : d);
    }
  }

  async function handleEnviarComentario() {
    if (!novoComentario.trim() || !detalheOp || !usuario) return;
    setEnviandoComentario(true);
    try {
      const novo = await criarComentario(detalheOp.id, usuario.id, novoComentario.trim());
      setComentarios((prev: CRMComentario[]) => [...prev, novo]);
      setNovoComentario("");
    } finally { setEnviandoComentario(false); }
  }

  // ── KPIs ────────────────────────────────────────────────────────

  const opAtivas = operacoes.filter((o) =>
    o.status === "em_estruturacao" || o.status === "lancada" || o.status === "distribuindo"
  );
  const pipeline = opAtivas.reduce((s, o) => s + opVE(o), 0);
  const receita  = operacoes
    .filter((o) => o.status === "meta_atingida")
    .reduce((s, o) => s + opVE(o), 0);
  const taxaConversao = clientes.length > 0
    ? Math.round((clientes.filter((c) => c.status === "ativo").length / clientes.length) * 100)
    : 0;

  // ── Filtered lists ───────────────────────────────────────────────

  const clientesVisiveis = clientes.filter((c: CRMCliente) => {
    if (categoriaAtiva === "sem" && c.categoria_assessor) return false;
    if (categoriaAtiva !== "todos" && categoriaAtiva !== "sem" && c.categoria_assessor !== categoriaAtiva) return false;
    if (filtroStatus !== "todos" && c.status !== filtroStatus) return false;
    return true;
  });

  // ── Handlers ────────────────────────────────────────────────────

  async function handleCriarCliente() {
    if (!formCliente.nome.trim()) return;
    setSalvando(true);
    try {
      await criarCliente({
        nome: formCliente.nome,
        email: formCliente.email || null,
        telefone: formCliente.telefone || null,
        empresa: formCliente.empresa || null,
        tipo: formCliente.tipo,
        segmento: null,
        categoria_assessor: formCliente.categoria_assessor || null,
        status: formCliente.status,
        responsavel_id: formCliente.responsavel_id || null,
        originador_id: formCliente.originador_id || null,
        valor_potencial: 0,
        persona: formCliente.persona.length > 0 ? formCliente.persona : null,
        prioridade: formCliente.prioridade,
        prazo: formCliente.prazo || null,
        notas: formCliente.notas || null,
      });
      setModalCliente(false);
      setFormCliente({ nome: "", email: "", telefone: "", empresa: "", tipo: "pj", categoria_assessor: "", status: "lead", responsavel_id: "", originador_id: "", persona: [], prioridade: "media", prazo: "", notas: "" });
      await reloadAll();
    } finally { setSalvando(false); }
  }

  async function handleCriarOp() {
    if (!formOp.titulo.trim() || !formOp.data_inicio || !formOp.proximo_followup) return;
    setSalvando(true);
    try {
      const ve = parseFloat(formOp.valor_estruturado) || 0;
      const vd = parseFloat(formOp.valor_distribuido) || 0;
      await criarOperacao({
        titulo: formOp.titulo,
        tipo: formOp.tipo || null,
        cliente_id: formOp.cliente_id || null,
        status: formOp.status,
        responsavel_id: formOp.responsavel_id || null,
        originador_id: formOp.originador_id || null,
        valor: ve,
        valor_estruturado: ve,
        valor_distribuido: vd,
        data_inicio: formOp.data_inicio || null,
        proximo_followup: formOp.proximo_followup || null,
        prioridade: formOp.prioridade,
        prazo: formOp.prazo || null,
        descricao: formOp.descricao || null,
      });
      setModalOp(false);
      setFormOp({ titulo: "", tipo: "", cliente_id: "", status: "em_estruturacao", responsavel_id: "", originador_id: "", valor_estruturado: "", valor_distribuido: "", data_inicio: "", proximo_followup: "", prioridade: "media", prazo: "", descricao: "" });
      await reloadAll();
    } finally { setSalvando(false); }
  }

  // ── Drag handlers ────────────────────────────────────────────────

  async function handleAvancarOp(op: CRMOperacao) {
    const idx = OP_FLOW.indexOf(op.status);
    if (idx < 0 || idx >= OP_FLOW.length - 1) return;
    const novoStatus = OP_FLOW[idx + 1];
    setOperacoes((prev) => prev.map((o) => o.id === op.id ? { ...o, status: novoStatus } : o));
    if (detalheOp?.id === op.id) setDetalheOp((d) => d ? { ...d, status: novoStatus } : d);
    await atualizarOperacao(op.id, { status: novoStatus });
  }

  async function handlePausarOp(op: CRMOperacao) {
    setOperacoes((prev) => prev.map((o) => o.id === op.id ? { ...o, status: "pausada" } : o));
    if (detalheOp?.id === op.id) setDetalheOp((d) => d ? { ...d, status: "pausada" } : d);
    await atualizarOperacao(op.id, { status: "pausada" });
  }

  async function handleEncerrarOp(op: CRMOperacao) {
    setOperacoes((prev) => prev.map((o) => o.id === op.id ? { ...o, status: "encerrada" } : o));
    setDetalheOp(null);
    await atualizarOperacao(op.id, { status: "encerrada" });
  }

  async function handleRetomarOp(op: CRMOperacao) {
    const novoStatus: CRMOpStatus = "distribuindo";
    setOperacoes((prev) => prev.map((o) => o.id === op.id ? { ...o, status: novoStatus } : o));
    if (detalheOp?.id === op.id) setDetalheOp((d) => d ? { ...d, status: novoStatus } : d);
    await atualizarOperacao(op.id, { status: novoStatus });
  }

  async function handleAvancarCliente(cliente: CRMCliente) {
    const flow: CRMCliente["status"][] = ["lead", "prospecto", "qualificado", "ativo"];
    const idx = flow.indexOf(cliente.status);
    if (idx >= flow.length - 1) return;
    await atualizarCliente(cliente.id, { status: flow[idx + 1] });
    await reloadAll();
    if (detalheCliente?.id === cliente.id) setDetalheCliente((d) => d ? { ...d, status: flow[idx + 1] } : d);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleClienteDragStart(e: any, id: string) {
    draggingClienteRef.current = id;
    setDraggingClienteId(id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
  }

  function handleClienteDragEnd() {
    setDraggingClienteId(null);
    setDragOverClienteStatus(null);
    draggingClienteRef.current = null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleClienteDragOver(e: any, status: string) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    setDragOverClienteStatus(status);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function handleClienteDrop(e: any, novoStatus: CRMCliente["status"]) {
    e.preventDefault();
    const id = draggingClienteRef.current;
    if (!id) return;
    const cliente = clientes.find((c) => c.id === id);
    if (!cliente || cliente.status === novoStatus) { handleClienteDragEnd(); return; }
    setClientes((prev) => prev.map((c) => c.id === id ? { ...c, status: novoStatus } : c));
    handleClienteDragEnd();
    try {
      await atualizarCliente(id, { status: novoStatus });
      if (detalheCliente?.id === id) setDetalheCliente((d) => d ? { ...d, status: novoStatus } : d);
    } catch {
      setClientes((prev) => prev.map((c) => c.id === id ? { ...c, status: cliente.status } : c));
    }
  }

  // ── Render ───────────────────────────────────────────────────────

  const formOpInvalid = !formOp.titulo.trim() || !formOp.data_inicio || !formOp.proximo_followup;

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-pos/10 flex items-center justify-center">
                <TrendingUp size={20} className="text-pos" />
              </div>
              <div>
                <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em] leading-tight">CRM Comercial</h1>
                <p className="text-rise-fg-3 text-[13px]">Departamento Comercial</p>
              </div>
            </div>
          </div>
          {podeEditarComercial && tab === "assessores" && visaoAssessores === "carteira" && (
            <button
              onClick={() => setModalCliente(true)}
              className="bg-inverse text-on-inverse h-10 px-4 rounded-[10px] font-semibold text-[14px] flex items-center gap-2 hover:bg-inverse-hover transition-colors mt-1"
            >
              <Plus size={18} />
              Novo Assessor
            </button>
          )}
        </div>

        {!podeEditarComercial && (
          <div className="mb-6 flex items-center gap-2 rounded-[10px] border border-rise-line-2 bg-rise-surface px-4 py-3 text-rise-fg-2 text-[13px]">
            <Eye size={15} className="flex-shrink-0" />
            Você está vendo o Comercial em modo leitura. Só a equipe do Comercial faz alterações.
          </div>
        )}

        <SolicitacoesDepartamento departamentoId="comercial" nome="Comercial" />

        {/* Tabs principais */}
        <div className="flex gap-0 mb-5 border-b border-rise-line-2">
          {([
            ["infraestrutura", <Landmark size={14} />, null],
            ["assessores",     <Users size={14} />,    clientes.length],
            ["fidc_like",      <Coins size={14} />,    null],
          ] as const).map(([t, icon, count]) => (
            <button key={t} onClick={() => { setTab(t); setFiltroStatus("todos"); setCategoriaAtiva("todos"); }}
              className={`flex items-center gap-1.5 px-5 py-2.5 text-[13px] font-semibold transition-colors border-b-2 -mb-px ${
                tab === t
                  ? "border-brand text-brand"
                  : "border-transparent text-rise-fg-4 hover:text-rise-fg-2"
              }`}>
              {icon}
              {TRILHA_CONFIG[t].label}
              {count !== null && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ml-0.5 ${
                  tab === t ? "bg-brand/20 text-brand" : "bg-rise-raised text-rise-fg-4"
                }`}>{count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Aba Assessores: visão + categorias */}
        {tab === "assessores" && (
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="flex gap-1 bg-rise-surface border border-rise-line-2 rounded-[14px] p-1">
              {([
                ["carteira",     "Carteira de assessores", <Users size={13} />],
                ["distribuicao", "Pipeline de distribuição", <Network size={13} />],
              ] as const).map(([v, label, icon]) => (
                <button key={v} onClick={() => setVisaoAssessores(v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${
                    visaoAssessores === v ? "bg-rise-subtle text-brand" : "text-rise-fg-4 hover:text-rise-fg-2"
                  }`}>
                  {icon}{label}
                </button>
              ))}
            </div>

            {visaoAssessores === "carteira" && (
              <div className="flex items-center gap-1 flex-wrap">
                {(["todos", "nativo", "comprometido", "potencial", "sem"] as const).map((cat) => {
                  const cfg = cat === "todos" || cat === "sem" ? null : CATEGORIA_ASSESSOR[cat];
                  const count = cat === "todos" ? clientes.length
                    : cat === "sem" ? clientes.filter((c) => !c.categoria_assessor).length
                    : clientes.filter((c) => c.categoria_assessor === cat).length;
                  const isActive = categoriaAtiva === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => { setCategoriaAtiva(cat); setFiltroStatus("todos"); }}
                      title={cfg?.descricao}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors border ${
                        isActive ? "border-current" : "border-transparent text-rise-fg-4 hover:text-rise-fg-2 hover:bg-rise-raised"
                      }`}
                      style={isActive ? {
                        backgroundColor: cfg ? `${tint(cfg.color, 0x15)}` : "var(--rise-raised)",
                        color: cfg ? cfg.color : "var(--rise-fg)",
                        borderColor: cfg ? `${tint(cfg.color, 0x40)}` : "var(--rise-line)",
                      } : undefined}
                    >
                      {cat === "todos" ? "Todos" : cat === "sem" ? "A classificar" : cfg!.label}
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: isActive ? (cfg ? `${tint(cfg.color, 0x25)}` : "var(--rise-line)") : "var(--rise-raised)",
                          color: isActive ? (cfg ? cfg.color : "var(--rise-fg)") : "var(--rise-fg-4)",
                        }}>{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Content */}
        {tab !== "assessores" || visaoAssessores === "distribuicao" ? (
          <PipelineParceiros trilha={tab} />
        ) : loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="text-brand animate-spin" />
          </div>
        ) : (

          /* ── Carteira de assessores (Kanban) ── */
          <div className="flex gap-4 overflow-x-auto pb-4 select-none">
            {Object.entries(CLIENTE_STATUS).map(([statusKey, stCfg]) => {
              const colClientes = clientesVisiveis.filter((c) => c.status === statusKey);
              const isOver = dragOverClienteStatus === statusKey;
              return (
                <div
                  key={statusKey}
                  className="flex-shrink-0 transition-colors"
                  style={{ width: "260px" }}
                  onDragOver={(e) => handleClienteDragOver(e, statusKey)}
                  onDragLeave={() => setDragOverClienteStatus(null)}
                  onDrop={(e) => handleClienteDrop(e, statusKey as CRMCliente["status"])}
                >
                  {/* Column header */}
                  <div
                    className="rounded-xl p-3 mb-3 border transition-colors"
                    style={{
                      borderColor: isOver ? stCfg.color : `${tint(stCfg.color, 0x30)}`,
                      backgroundColor: isOver ? `${tint(stCfg.color, 0x18)}` : `${tint(stCfg.color, 0x08)}`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[13px]" style={{ color: stCfg.color }}>{stCfg.label}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: `${tint(stCfg.color, 0x20)}`, color: stCfg.color }}>
                        {colClientes.length}
                      </span>
                    </div>
                  </div>

                  {/* Cards */}
                  <div className="space-y-2.5 min-h-[60px]">
                    {colClientes.length === 0 ? (
                      <div
                        className="border border-dashed rounded-xl p-5 text-center transition-colors"
                        style={{ borderColor: isOver ? stCfg.color : "var(--rise-line-2)", backgroundColor: isOver ? `${tint(stCfg.color, 0x08)}` : "transparent" }}
                      >
                        <p className="text-rise-fg-3 text-[12px]">{isOver ? "Soltar aqui" : "Sem assessores"}</p>
                      </div>
                    ) : colClientes.map((cliente: CRMCliente) => {
                      const isDragging = draggingClienteId === cliente.id;
                      const pr = PRIORIDADE_COLOR[cliente.prioridade as keyof typeof PRIORIDADE_COLOR] ?? "var(--rise-fg-3)";
                      const catCfg = cliente.categoria_assessor ? CATEGORIA_ASSESSOR[cliente.categoria_assessor] : null;
                      return (
                        <div
                          key={cliente.id}
                          draggable={podeEditarComercial}
                          onDragStart={(e) => handleClienteDragStart(e, cliente.id)}
                          onDragEnd={handleClienteDragEnd}
                          onClick={() => setDetalheCliente(cliente)}
                          className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4 cursor-pointer hover:border-rise-line-3 transition-colors"
                          style={{ opacity: isDragging ? 0.4 : 1 }}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1 min-w-0 pr-1.5">
                              <h4 className="text-rise-fg font-semibold text-[13px] truncate leading-snug">{cliente.nome}</h4>
                              {cliente.empresa && <p className="text-rise-fg-3 text-[11px] mt-0.5 truncate">{cliente.empresa}</p>}
                            </div>
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded flex-shrink-0"
                              style={catCfg
                                ? { backgroundColor: `${tint(catCfg.color, 0x18)}`, color: catCfg.color }
                                : { backgroundColor: "var(--rise-raised)", color: "var(--rise-fg-4)" }}>
                              {catCfg?.label ?? "A classificar"}
                            </span>
                          </div>

                          <div className="space-y-1 mb-2.5">
                            {cliente.email && (
                              <p className="text-rise-fg-3 text-[11px] flex items-center gap-1.5 truncate">
                                <Mail size={10} />{cliente.email}
                              </p>
                            )}
                            {cliente.telefone && (
                              <p className="text-rise-fg-3 text-[11px] flex items-center gap-1.5">
                                <Phone size={10} />{cliente.telefone}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-2.5 border-t border-rise-raised">
                            <div className="flex items-center gap-1.5">
                              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: pr }} />
                              <span className="text-[11px]" style={{ color: pr }}>
                                {cliente.prioridade.charAt(0).toUpperCase() + cliente.prioridade.slice(1)}
                              </span>
                            </div>
                            {cliente.responsavel && (
                              <span className="flex items-center gap-1 text-[11px] text-rise-fg-4">
                                <span className="w-4 h-4 rounded-full bg-brand/15 flex items-center justify-center text-brand text-[9px] font-semibold">
                                  {cliente.responsavel.nome.charAt(0)}
                                </span>
                                {cliente.responsavel.nome.split(" ")[0]}
                              </span>
                            )}
                          </div>

                          {cliente.persona && cliente.persona.length > 0 && (
                            <div className="flex gap-1 flex-wrap mt-2">
                              {cliente.persona.map((p) => (
                                <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-brand/10 text-brand">{p}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

        )}
      </div>

      {/* ══ Modal: Novo Assessor ══ */}
      {modalCliente && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[560px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-rise-fg text-[18px] font-semibold">Novo Assessor / Escritório</h2>
              <button onClick={() => setModalCliente(false)} className="text-rise-fg-4 hover:text-rise-fg"><X size={20} /></button>
            </div>

            <div className="space-y-4">
              {/* Categoria */}
              <div>
                <label className="text-rise-fg-2 text-[12px] mb-2 block">Categoria do assessor</label>
                <div className="flex gap-2">
                  {(Object.entries(CATEGORIA_ASSESSOR) as [CategoriaAssessor, { label: string; color: string; descricao: string }][]).map(([v, cfg]) => (
                    <button key={v} type="button" title={cfg.descricao}
                      onClick={() => setFormCliente((f) => ({ ...f, categoria_assessor: f.categoria_assessor === v ? "" : v }))}
                      className={`flex-1 py-2 rounded-lg text-[12px] font-semibold border transition-colors ${
                        formCliente.categoria_assessor === v ? "border-current" : "bg-rise-raised border-rise-line text-rise-fg-3 hover:border-rise-line-3"
                      }`}
                      style={formCliente.categoria_assessor === v ? { backgroundColor: `${tint(cfg.color, 0x15)}`, borderColor: `${tint(cfg.color, 0x50)}`, color: cfg.color } : undefined}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
                <p className="text-rise-fg-3 text-[11px] mt-1.5">
                  {formCliente.categoria_assessor ? CATEGORIA_ASSESSOR[formCliente.categoria_assessor].descricao : "Opcional: pode ser definida depois."}
                </p>
              </div>

              {/* Tipo */}
              <div>
                <label className="text-rise-fg-2 text-[12px] mb-2 block">Tipo de Cliente</label>
                <div className="flex gap-2">
                  {([["pj", "B2B — Pessoa Jurídica"], ["pf", "PF — Pessoa Física"]] as const).map(([v, label]) => (
                    <button key={v} type="button"
                      onClick={() => setFormCliente((f) => ({ ...f, tipo: v }))}
                      className={`flex-1 py-2 rounded-lg text-[13px] font-semibold border transition-colors ${
                        formCliente.tipo === v ? "bg-brand/15 border-brand/50 text-brand" : "bg-rise-raised border-rise-line text-rise-fg-3 hover:border-rise-line-3"
                      }`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Nome *</label>
                  <input value={formCliente.nome} onChange={(e) => setFormCliente((f) => ({ ...f, nome: e.target.value }))}
                    placeholder="Nome completo ou razão social"
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Empresa</label>
                  <input value={formCliente.empresa} onChange={(e) => setFormCliente((f) => ({ ...f, empresa: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Status</label>
                  <select value={formCliente.status} onChange={(e) => setFormCliente((f) => ({ ...f, status: e.target.value as CRMCliente["status"] }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    {Object.entries(CLIENTE_STATUS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Email</label>
                  <input type="email" value={formCliente.email} onChange={(e) => setFormCliente((f) => ({ ...f, email: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Telefone</label>
                  <input value={formCliente.telefone} onChange={(e) => setFormCliente((f) => ({ ...f, telefone: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Responsável</label>
                  <select value={formCliente.responsavel_id} onChange={(e) => setFormCliente((f) => ({ ...f, responsavel_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Originador</label>
                  <select value={formCliente.originador_id} onChange={(e) => setFormCliente((f) => ({ ...f, originador_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-rise-fg-2 text-[12px] mb-2 block">Persona <span className="text-rise-fg-4">(múltipla escolha)</span></label>
                  <div className="flex flex-wrap gap-2">
                    {["Gestora", "Administradora", "Escritórios", "Outros"].map((p) => {
                      const ativo = formCliente.persona.includes(p);
                      return (
                        <button key={p} type="button"
                          onClick={() => setFormCliente((f) => ({ ...f, persona: ativo ? f.persona.filter((x) => x !== p) : [...f.persona, p] }))}
                          className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-colors border ${
                            ativo ? "bg-brand/15 border-brand/50 text-brand" : "bg-rise-raised border-rise-line text-rise-fg-3 hover:border-rise-line-3 hover:text-rise-fg-2"
                          }`}>
                          {ativo && <span className="mr-1.5">✓</span>}{p}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Prioridade</label>
                  <select value={formCliente.prioridade} onChange={(e) => setFormCliente((f) => ({ ...f, prioridade: e.target.value as CRMCliente["prioridade"] }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Prazo</label>
                  <input type="date" value={formCliente.prazo} onChange={(e) => setFormCliente((f) => ({ ...f, prazo: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div className="col-span-2">
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Notas</label>
                  <textarea value={formCliente.notas} onChange={(e) => setFormCliente((f) => ({ ...f, notas: e.target.value }))}
                    rows={2} placeholder="Observações sobre o assessor..."
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] resize-none focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setModalCliente(false)}
                className="flex-1 bg-rise-raised border border-rise-line text-rise-fg-2 py-2.5 rounded-lg text-[14px] hover:text-rise-fg transition-colors">
                Cancelar
              </button>
              <button onClick={handleCriarCliente} disabled={!formCliente.nome.trim() || salvando}
                className="flex-1 bg-inverse text-on-inverse py-2.5 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {salvando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {salvando ? "Salvando..." : "Cadastrar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Modal: Nova Operação ══ */}
      {modalOp && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[560px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-rise-fg text-[18px] font-semibold">Nova Operação</h2>
              <button onClick={() => setModalOp(false)} className="text-rise-fg-4 hover:text-rise-fg"><X size={20} /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Título *</label>
                <input value={formOp.titulo} onChange={(e) => setFormOp((f) => ({ ...f, titulo: e.target.value }))}
                  placeholder="Ex: Fundo Imobiliário XYZ — Série 2"
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
              </div>

              {/* Status */}
              <div>
                <label className="text-rise-fg-2 text-[12px] mb-2 block">Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.entries(OP_STATUS_CONFIG) as [CRMOpStatus, { label: string; color: string }][]).map(([v, cfg]) => (
                    <button key={v} type="button"
                      onClick={() => setFormOp((f) => ({ ...f, status: v }))}
                      className={`py-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                        formOp.status === v ? "border-current" : "bg-rise-raised border-rise-line-2 text-rise-fg-4 hover:border-rise-line-3"
                      }`}
                      style={formOp.status === v ? { backgroundColor: `${tint(cfg.color, 0x15)}`, borderColor: `${tint(cfg.color, 0x50)}`, color: cfg.color } : undefined}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Valores */}
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Valor Meta (R$) *</label>
                  <input type="number" value={formOp.valor_estruturado} onChange={(e) => setFormOp((f) => ({ ...f, valor_estruturado: e.target.value }))}
                    placeholder="10000000"
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Distribuído (R$)</label>
                  <input type="number" value={formOp.valor_distribuido} onChange={(e) => setFormOp((f) => ({ ...f, valor_distribuido: e.target.value }))}
                    placeholder="0"
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>

                {/* Datas obrigatórias */}
                <div>
                  <label className={`text-[12px] mb-1.5 block ${!formOp.data_inicio ? "text-neg" : "text-rise-fg-2"}`}>
                    Data de Início *
                  </label>
                  <input type="date" value={formOp.data_inicio} onChange={(e) => setFormOp((f) => ({ ...f, data_inicio: e.target.value }))}
                    className={`w-full bg-rise-raised border rounded-lg px-4 py-2.5 text-rise-fg text-[13px] focus:outline-none ${
                      !formOp.data_inicio ? "border-neg/50 focus:border-neg" : "border-rise-line focus:border-brand"
                    }`} />
                </div>
                <div>
                  <label className={`text-[12px] mb-1.5 block ${!formOp.proximo_followup ? "text-neg" : "text-rise-fg-2"}`}>
                    Próximo Follow-up *
                  </label>
                  <input type="date" value={formOp.proximo_followup} onChange={(e) => setFormOp((f) => ({ ...f, proximo_followup: e.target.value }))}
                    className={`w-full bg-rise-raised border rounded-lg px-4 py-2.5 text-rise-fg text-[13px] focus:outline-none ${
                      !formOp.proximo_followup ? "border-neg/50 focus:border-neg" : "border-rise-line focus:border-brand"
                    }`} />
                </div>

                {/* Cliente / Responsável / Originador */}
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Cliente</label>
                  <select value={formOp.cliente_id} onChange={(e) => setFormOp((f) => ({ ...f, cliente_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Prioridade</label>
                  <select value={formOp.prioridade} onChange={(e) => setFormOp((f) => ({ ...f, prioridade: e.target.value as CRMOperacao["prioridade"] }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Responsável</label>
                  <select value={formOp.responsavel_id} onChange={(e) => setFormOp((f) => ({ ...f, responsavel_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Originador</label>
                  <select value={formOp.originador_id} onChange={(e) => setFormOp((f) => ({ ...f, originador_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Tipo / Produto</label>
                  <input value={formOp.tipo} onChange={(e) => setFormOp((f) => ({ ...f, tipo: e.target.value }))}
                    placeholder="Ex: FII, CRI, Ações..."
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
                <div className="col-span-2">
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Descrição</label>
                  <textarea value={formOp.descricao} onChange={(e) => setFormOp((f) => ({ ...f, descricao: e.target.value }))}
                    rows={2} className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] resize-none focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
                </div>
              </div>

              {formOpInvalid && (
                <p className="text-neg text-[12px] flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  Título, Data de Início e Próximo Follow-up são obrigatórios.
                </p>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setModalOp(false)}
                className="flex-1 bg-rise-raised border border-rise-line text-rise-fg-2 py-2.5 rounded-lg text-[14px] hover:text-rise-fg transition-colors">
                Cancelar
              </button>
              <button onClick={handleCriarOp} disabled={formOpInvalid || salvando}
                className="flex-1 bg-inverse text-on-inverse py-2.5 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {salvando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {salvando ? "Salvando..." : "Criar Operação"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Modal: Detalhe Operação ══ */}
      {detalheOp && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[540px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">

            {/* Header */}
            <div className="flex items-start justify-between mb-5">
              <div className="flex items-start gap-3 flex-1 pr-4">
                <span
                  className="w-3 h-3 rounded-full mt-1.5 flex-shrink-0"
                  style={{ backgroundColor: PRIORIDADE_COLOR[detalheOp.prioridade as keyof typeof PRIORIDADE_COLOR] ?? "var(--rise-fg-4)" }}
                />
                <div>
                  <h2 className="text-rise-fg text-[18px] font-semibold leading-snug">{detalheOp.titulo}</h2>
                  {detalheOp.tipo && (
                    <p className="text-rise-fg-3 text-[12px] mt-0.5 flex items-center gap-1.5">
                      <Tag size={11} />{detalheOp.tipo}
                    </p>
                  )}
                </div>
              </div>
              <button onClick={() => setDetalheOp(null)} className="text-rise-fg-4 hover:text-rise-fg flex-shrink-0"><X size={20} /></button>
            </div>

            {/* Status flow */}
            <div className="flex items-center gap-1 mb-5 overflow-x-auto">
              {Object.entries(OP_STATUS_CONFIG).map(([sk, sc], i, arr) => {
                const statusKeys = Object.keys(OP_STATUS_CONFIG);
                const curIdx = statusKeys.indexOf(detalheOp.status);
                const thisIdx = statusKeys.indexOf(sk);
                const isPast = thisIdx < curIdx;
                const isCurrent = sk === detalheOp.status;
                return (
                  <div key={sk} className="flex items-center gap-1 flex-shrink-0">
                    <div className="px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors"
                      style={{
                        backgroundColor: isCurrent ? sc.color : isPast ? `${tint(sc.color, 0x30)}` : "var(--rise-raised)",
                        color: isCurrent ? "var(--rise-on-inverse)" : isPast ? sc.color : "var(--rise-fg-4)",
                        border: `1px solid ${isCurrent ? sc.color : isPast ? `${tint(sc.color, 0x40)}` : "var(--rise-line-2)"}`,
                      }}>
                      {sc.label}
                    </div>
                    {i < arr.length - 1 && <ChevronRight size={10} className="text-rise-fg-4 flex-shrink-0" />}
                  </div>
                );
              })}
            </div>

            {/* Info grid */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {[
                { label: "Cliente",     value: detalheOp.cliente?.nome ?? "—",             color: "var(--rise-fg)" },
                { label: "Prioridade",  value: detalheOp.prioridade.charAt(0).toUpperCase() + detalheOp.prioridade.slice(1), color: PRIORIDADE_COLOR[detalheOp.prioridade as keyof typeof PRIORIDADE_COLOR] ?? "var(--rise-fg)" },
                { label: "Responsável", value: detalheOp.responsavel?.nome ?? "—",         color: "var(--rise-fg)" },
                { label: "Originador",  value: detalheOp.originador?.nome ?? "—",          color: "var(--rise-fg-3)" },
              ].map((row) => (
                <div key={row.label} className="bg-rise-surface rounded-xl p-3">
                  <p className="text-rise-fg-3 text-[11px] mb-1">{row.label}</p>
                  <p className="font-semibold text-[13px]" style={{ color: row.color }}>{row.value}</p>
                </div>
              ))}
            </div>

            {/* Valor / Distribuição */}
            <DistributionProgress estruturado={opVE(detalheOp)} distribuido={opVD(detalheOp)} size="lg" />

            {/* Datas */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {detalheOp.data_inicio && (
                <div className="bg-rise-surface rounded-xl p-3">
                  <p className="text-rise-fg-3 text-[11px] mb-1 flex items-center gap-1"><Calendar size={10} />Início</p>
                  <p className="text-rise-fg font-semibold text-[13px]">
                    {new Date(detalheOp.data_inicio).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
              )}
              {detalheOp.proximo_followup && (() => {
                const vencido = isFollowupVencido(detalheOp.proximo_followup);
                return (
                  <div className={`rounded-xl p-3 ${vencido ? "bg-neg/10 border border-neg/30" : "bg-rise-surface"}`}>
                    <p className={`text-[11px] mb-1 flex items-center gap-1 ${vencido ? "text-neg" : "text-rise-fg-4"}`}>
                      {vencido ? <AlertTriangle size={10} /> : <Calendar size={10} />}
                      {vencido ? "Follow-up Vencido" : "Próximo Follow-up"}
                    </p>
                    <p className={`font-semibold text-[13px] ${vencido ? "text-neg" : "text-rise-fg"}`}>
                      {new Date(detalheOp.proximo_followup).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                    </p>
                  </div>
                );
              })()}
            </div>

            {/* Prazo */}
            {detalheOp.prazo && (
              <div className="bg-rise-surface rounded-xl p-3 mb-4 flex items-center justify-between">
                <span className="text-rise-fg-3 text-[12px] flex items-center gap-1"><Calendar size={11} />Prazo Final</span>
                <span className="text-rise-fg font-semibold text-[13px]">
                  {paraData(detalheOp.prazo).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              </div>
            )}

            {/* Descrição */}
            {detalheOp.descricao && (
              <div className="bg-rise-surface rounded-xl p-4 mb-4">
                <p className="text-rise-fg-3 text-[11px] mb-1.5">Descrição</p>
                <p className="text-rise-fg-2 text-[13px] leading-relaxed">{detalheOp.descricao}</p>
              </div>
            )}

            <p className="text-rise-fg-3 text-[11px] mb-5">
              Criada em {new Date(detalheOp.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}
            </p>

            {/* Actions */}
            {detalheOp.status !== "meta_atingida" && detalheOp.status !== "encerrada" && (
              <div className="flex gap-2 mb-6 flex-wrap">
                {detalheOp.status === "pausada" ? (
                  <button
                    onClick={() => handleRetomarOp(detalheOp)}
                    className="flex-1 bg-brand/15 border border-brand/30 text-brand py-2.5 rounded-lg text-[13px] font-semibold hover:bg-brand/25 transition-colors flex items-center justify-center gap-2">
                    <PlayCircle size={15} />Retomar
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => handleAvancarOp(detalheOp)}
                      disabled={!OP_FLOW.includes(detalheOp.status) || OP_FLOW.indexOf(detalheOp.status) >= OP_FLOW.length - 1}
                      className="flex-1 bg-brand/15 border border-brand/30 text-brand py-2.5 rounded-lg text-[13px] font-semibold hover:bg-brand/25 transition-colors flex items-center justify-center gap-2 disabled:opacity-40">
                      <ChevronRight size={15} />Avançar Status
                    </button>
                    <button
                      onClick={() => handlePausarOp(detalheOp)}
                      className="px-4 bg-neg/10 border border-neg/30 text-neg py-2.5 rounded-lg text-[13px] font-semibold hover:bg-neg/20 transition-colors flex items-center gap-1.5">
                      <PauseCircle size={14} />Pausar
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleEncerrarOp(detalheOp)}
                  className="px-4 bg-rise-fg-4/10 border border-rise-fg-4/30 text-rise-fg-4 py-2.5 rounded-lg text-[13px] font-semibold hover:bg-rise-fg-4/20 hover:text-rise-fg-3 transition-colors flex items-center gap-1.5">
                  <XCircle size={14} />Encerrar
                </button>
              </div>
            )}

            {/* ── Comentários ── */}
            <div className="border-t border-rise-line-2 pt-5">
              <div className="flex items-center gap-2 mb-4">
                <MessageCircle size={15} className="text-rise-fg-4" />
                <span className="text-rise-fg-2 text-[13px] font-semibold">Comentários</span>
                {comentarios.length > 0 && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rise-raised text-rise-fg-4">{comentarios.length}</span>
                )}
              </div>

              {comentarios.length === 0 ? (
                <p className="text-rise-fg-3 text-[12px] mb-4">Nenhum comentário ainda.</p>
              ) : (
                <div className="space-y-3 mb-4 max-h-[220px] overflow-y-auto pr-1">
                  {comentarios.map((c: CRMComentario) => (
                    <div key={c.id} className="flex gap-3">
                      <span className="w-7 h-7 rounded-full bg-info/15 flex items-center justify-center text-info text-[11px] font-semibold flex-shrink-0 mt-0.5">
                        {c.usuario?.nome?.charAt(0)?.toUpperCase() ?? "?"}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-2 mb-0.5">
                          <span className="text-rise-fg text-[12px] font-semibold">{c.usuario?.nome ?? "Usuário"}</span>
                          <span className="text-rise-fg-3 text-[10px]">
                            {new Date(c.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className="text-rise-fg-2 text-[13px] leading-relaxed break-words">{c.conteudo}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <textarea
                  value={novoComentario}
                  onChange={(e) => setNovoComentario(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleEnviarComentario(); }}
                  placeholder="Adicionar comentário... (Ctrl+Enter para enviar)"
                  rows={2}
                  className="flex-1 bg-rise-surface border border-rise-line-2 rounded-[14px] px-4 py-2.5 text-rise-fg text-[13px] resize-none focus:border-info focus:outline-none placeholder-rise-fg-4"
                />
                <button
                  onClick={handleEnviarComentario}
                  disabled={!novoComentario.trim() || enviandoComentario}
                  className="px-3 bg-info/15 border border-info/30 text-info rounded-xl hover:bg-info/25 transition-colors disabled:opacity-40 flex items-center justify-center"
                >
                  {enviandoComentario ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ Modal: Detalhe Cliente ══ */}
      {detalheCliente && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[640px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-rise-fg text-[18px] font-semibold">{detalheCliente.nome}</h2>
                {detalheCliente.empresa && <p className="text-rise-fg-3 text-[13px] mt-0.5">{detalheCliente.empresa}</p>}
              </div>
              <button onClick={() => setDetalheCliente(null)} className="text-rise-fg-4 hover:text-rise-fg"><X size={20} /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              {[
                { label: "Status",       value: CLIENTE_STATUS[detalheCliente.status]?.label, color: CLIENTE_STATUS[detalheCliente.status]?.color },
                { label: "Responsável",  value: detalheCliente.responsavel?.nome ?? "—",      color: "var(--rise-fg)" },
                { label: "Originador",   value: detalheCliente.originador?.nome ?? "—",       color: "var(--rise-fg-3)" },
              ].map((row) => (
                <div key={row.label} className="bg-rise-surface rounded-xl p-3">
                  <p className="text-rise-fg-3 text-[11px] mb-1">{row.label}</p>
                  <p className="font-semibold text-[13px]" style={{ color: row.color }}>{row.value}</p>
                </div>
              ))}
            </div>

            {/* Categoria do assessor */}
            <div className="mb-5">
              <p className="text-rise-fg-3 text-[11px] mb-2">Categoria do assessor</p>
              <div className="flex gap-2">
                {(Object.entries(CATEGORIA_ASSESSOR) as [CategoriaAssessor, { label: string; color: string; descricao: string }][]).map(([v, cfg]) => {
                  const ativo = detalheCliente.categoria_assessor === v;
                  return (
                    <button key={v} type="button" title={cfg.descricao}
                      onClick={() => handleCategoria(detalheCliente, ativo ? null : v)}
                      className={`flex-1 py-2 rounded-lg text-[12px] font-semibold border transition-colors ${
                        ativo ? "border-current" : "bg-rise-raised border-rise-line text-rise-fg-3 hover:border-rise-line-3"
                      }`}
                      style={ativo ? { backgroundColor: `${tint(cfg.color, 0x15)}`, borderColor: `${tint(cfg.color, 0x50)}`, color: cfg.color } : undefined}>
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-rise-fg-3 text-[11px] mt-1.5">
                {detalheCliente.categoria_assessor ? CATEGORIA_ASSESSOR[detalheCliente.categoria_assessor].descricao : "Ainda não classificado."}
              </p>
            </div>

            {detalheCliente.notas && (
              <div className="bg-rise-surface rounded-xl p-4 mb-4">
                <p className="text-rise-fg-3 text-[11px] mb-1">Notas</p>
                <p className="text-rise-fg-2 text-[13px] leading-relaxed">{detalheCliente.notas}</p>
              </div>
            )}

            {detalheCliente.status !== "ativo" && detalheCliente.status !== "inativo" && (
              <button onClick={() => handleAvancarCliente(detalheCliente)}
                className="w-full bg-brand/15 border border-brand/30 text-brand py-2.5 rounded-lg text-[14px] font-semibold hover:bg-brand/25 transition-colors flex items-center justify-center gap-2 mb-5">
                <ChevronRight size={16} />
                Avançar no Funil
              </button>
            )}

            {/* Operações vinculadas */}
            {(() => {
              const opsCliente = operacoes.filter((o: CRMOperacao) => o.cliente_id === detalheCliente.id);
              if (opsCliente.length === 0) return null;
              return (
                <div className="border-t border-rise-line-2 pt-5">
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingUp size={14} className="text-rise-fg-4" />
                    <span className="text-rise-fg-2 text-[13px] font-semibold">Operações vinculadas</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rise-raised text-rise-fg-4">{opsCliente.length}</span>
                  </div>
                  <div className="space-y-2">
                    {opsCliente.map((op: CRMOperacao) => {
                      const stCfg = OP_STATUS_CONFIG[op.status] ?? { color: "var(--rise-fg-3)", label: op.status };
                      return (
                        <button key={op.id} onClick={() => { setDetalheCliente(null); setDetalheOp(op); }}
                          className="w-full bg-rise-surface border border-rise-line-2 rounded-[14px] px-4 py-3 flex items-center justify-between hover:border-rise-line-3 transition-colors text-left">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: stCfg.color }} />
                            <span className="text-rise-fg text-[13px] font-medium truncate">{op.titulo}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                            {opVE(op) > 0 && (
                              <span className="text-pos text-[11px] font-semibold">{fmtValor(opVE(op))}</span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                              style={{ backgroundColor: `${tint(stCfg.color, 0x18)}`, color: stCfg.color }}>
                              {stCfg.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Feed de relacionamento */}
            <div className="border-t border-rise-line-2 pt-5 mt-5">
              <div className="flex items-center gap-2 mb-4">
                <MessageCircle size={14} className="text-rise-fg-4" />
                <span className="text-rise-fg-2 text-[13px] font-semibold">Saúde do relacionamento</span>
              </div>
              <FeedInteracoes
                itens={notasCliente}
                usuarioNome={usuario?.nome}
                placeholder="Engajamento, alinhamento, pendências operacionais..."
                onEnviar={handleEnviarNota}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
