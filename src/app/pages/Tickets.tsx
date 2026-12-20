import { tint } from "../../lib/cor";
import { useState, useEffect } from "react";
import { LinksPublicosModal } from "../components/tickets/LinksPublicosModal";
import { AnexosTicket } from "../components/tickets/AnexosTicket";
import {
  getTickets, criarTicket, atualizarTicket, fecharTicket,
  type TicketDB,
} from "../../lib/services/tickets";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { useAuth } from "../context/AuthContext";
import { moverParaLixeira } from "../../lib/services/lixeira";
import { Pagina, CabecalhoPagina, Kpis, Kpi } from "../components/common/Pagina";
import { botaoPrimarioCls, botaoSecundarioCls } from "../components/common/estilos";
import {
  Plus, X, ChevronRight,
  AlertTriangle, Bug, Lightbulb, Wrench,
  Clock, CheckCircle2, Loader2, Link2, Trash2,
} from "lucide-react";

// ── Config ────────────────────────────────────────────────────────────────────

const TIPO_CONFIG = {
  incidente:  { label: "Incidente",   icon: AlertTriangle, color: "var(--rise-neg)" },
  bug:        { label: "Bug",         icon: Bug,           color: "var(--rise-warn)" },
  solicitacao:{ label: "Solicitação", icon: Wrench,        color: "var(--rise-info)" },
  melhoria:   { label: "Melhoria",    icon: Lightbulb,     color: "var(--rise-brand)" },
};

const STATUS_CONFIG = {
  aberto:       { label: "Aberto",       color: "var(--rise-neg)" },
  em_analise:   { label: "Em Análise",   color: "var(--rise-warn)" },
  em_progresso: { label: "Em Progresso", color: "var(--rise-info)" },
  resolvido:    { label: "Resolvido",    color: "var(--rise-pos)" },
  fechado:      { label: "Fechado",      color: "var(--rise-fg-3)" },
};

const PRIORIDADE_CONFIG = {
  baixa:   { label: "Baixa",    color: "var(--rise-info)" },
  media:   { label: "Média",    color: "var(--rise-warn)" },
  alta:    { label: "Alta",     color: "var(--rise-neg)" },
  critica: { label: "Crítica",  color: "var(--rise-s4)" },
};

const STATUS_FLOW = ["aberto", "em_analise", "em_progresso", "resolvido", "fechado"] as const;

function fmtData(d: string) {
  return new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "2-digit" });
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Tickets() {
  const { usuario, podeEditar } = useAuth();
  const [tickets, setTickets]           = useState<TicketDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [usuarios, setUsuarios]         = useState<UsuarioDB[]>([]);
  const [loading, setLoading]           = useState(true);

  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroTipo, setFiltroTipo]     = useState("todos");

  const [modalAberto, setModalAberto]   = useState(false);
  const [detalhe, setDetalhe]           = useState<TicketDB | null>(null);
  const [salvando, setSalvando]         = useState(false);
  const [linksAberto, setLinksAberto]   = useState(false);

  const [form, setForm] = useState({
    titulo: "", descricao: "", tipo: "incidente" as TicketDB["tipo"],
    prioridade: "media" as TicketDB["prioridade"], departamento_id: "",
    responsavel_id: "", prazo: "",
  });

  useEffect(() => {
    Promise.all([getTickets(), getDepartamentos(), getUsuarios()])
      .then(([t, d, u]) => { setTickets(t); setDepartamentos(d); setUsuarios(u); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const reload = () => getTickets().then(setTickets).catch(console.error);

  const filtrados = tickets.filter((t) => {
    if (filtroStatus !== "todos" && t.status !== filtroStatus) return false;
    if (filtroTipo   !== "todos" && t.tipo   !== filtroTipo)   return false;
    return true;
  });

  // Kanban-style: agrupar por status
  const porStatus = STATUS_FLOW.map((s) => ({
    status: s,
    ...STATUS_CONFIG[s],
    items: filtrados.filter((t) => t.status === s),
  }));

  async function handleCriar() {
    if (!form.titulo.trim()) return;
    setSalvando(true);
    try {
      await criarTicket({
        titulo: form.titulo,
        descricao: form.descricao || null,
        tipo: form.tipo,
        prioridade: form.prioridade,
        status: "aberto",
        departamento_id: form.departamento_id || null,
        responsavel_id: form.responsavel_id || null,
        reportado_por: usuario?.id ?? null,
        prazo: form.prazo || null,
      });
      setModalAberto(false);
      setForm({ titulo: "", descricao: "", tipo: "incidente", prioridade: "media", departamento_id: "", responsavel_id: "", prazo: "" });
      await reload();
    } finally {
      setSalvando(false);
    }
  }

  async function avancarStatus(ticket: TicketDB) {
    const idx = STATUS_FLOW.indexOf(ticket.status);
    if (idx >= STATUS_FLOW.length - 1) return;
    const novoStatus = STATUS_FLOW[idx + 1];
    setTickets((prev) => prev.map((t) => t.id === ticket.id ? { ...t, status: novoStatus } : t));
    await atualizarTicket(ticket.id, { status: novoStatus });
    if (detalhe?.id === ticket.id) setDetalhe((d) => d ? { ...d, status: novoStatus } : d);
  }

  async function handleFechar(id: string) {
    await fecharTicket(id);
    setDetalhe(null);
    await reload();
  }

  const counts = {
    abertos: tickets.filter((t) => t.status === "aberto").length,
    criticos: tickets.filter((t) => t.prioridade === "critica" && t.status !== "fechado").length,
    resolvidos: tickets.filter((t) => t.status === "resolvido" || t.status === "fechado").length,
  };

  const filtroBtn = (on: boolean) =>
    `h-[30px] px-3 rounded-[6px] text-[13px] font-semibold whitespace-nowrap transition-colors ${
      on ? "bg-rise-raised text-brand" : "text-rise-fg-2 hover:text-rise-fg"
    }`;

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Tickets"
        descricao="Acompanhamento de incidentes, bugs e solicitações"
        acoes={
          <>
            {usuario?.isAdmin && (
              <button type="button" onClick={() => setLinksAberto(true)} className={botaoSecundarioCls}>
                <Link2 size={16} /> Links públicos
              </button>
            )}
            <button type="button" onClick={() => setModalAberto(true)} className={botaoPrimarioCls}>
              <Plus size={16} /> Novo ticket
            </button>
          </>
        }
      />

      <Kpis colunas={3}>
        <Kpi rotulo="Abertos" valor={counts.abertos} tom={counts.abertos ? "warn" : undefined} carregando={loading} />
        <Kpi rotulo="Críticos" valor={counts.criticos} tom={counts.criticos ? "neg" : undefined} carregando={loading} />
        <Kpi rotulo="Resolvidos" valor={counts.resolvidos} tom={counts.resolvidos ? "pos" : undefined} carregando={loading} />
      </Kpis>

      {/* Filtros */}
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <div role="group" aria-label="Status" className="inline-flex items-center bg-rise-bg border border-rise-line rounded-[8px] p-1 max-w-full overflow-x-auto">
          {["todos", ...Object.keys(STATUS_CONFIG)].map((s) => (
            <button key={s} type="button" aria-pressed={filtroStatus === s} onClick={() => setFiltroStatus(s)} className={filtroBtn(filtroStatus === s)}>
              {s === "todos" ? "Todos" : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG]?.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Tipo" className="inline-flex items-center bg-rise-bg border border-rise-line rounded-[8px] p-1 max-w-full overflow-x-auto">
          {["todos", ...Object.keys(TIPO_CONFIG)].map((t) => (
            <button key={t} type="button" aria-pressed={filtroTipo === t} onClick={() => setFiltroTipo(t)} className={filtroBtn(filtroTipo === t)}>
              {t === "todos" ? "Todos os tipos" : TIPO_CONFIG[t as keyof typeof TIPO_CONFIG]?.label}
            </button>
          ))}
        </div>
        <span className="ml-auto num text-rise-fg-3 text-[12px]">{filtrados.length} ticket{filtrados.length !== 1 ? "s" : ""}</span>
      </div>

        {/* Board por status */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="text-brand animate-spin" />
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-6">
            {porStatus.map((col) => (
              <div key={col.status} className="flex-shrink-0" style={{ width: "min(290px, 82vw)" }}>
                <div className="flex items-center justify-between px-3 h-10 mb-2 rounded-[10px] border bg-rise-surface border-rise-line-2">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ backgroundColor: col.color }} aria-hidden />
                    <span className="font-semibold text-[13px] text-rise-fg">{col.label}</span>
                  </div>
                  <span className="num inline-flex items-center h-5 px-1.5 rounded-[5px] border bg-neu-bg border-neu-bd text-neu-tx text-[11px] font-semibold">
                    {col.items.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {col.items.length === 0 ? (
                    <div className="border border-dashed border-rise-line-3 rounded-[12px] p-6 text-center">
                      <p className="text-rise-fg-3 text-[12px]">Sem tickets</p>
                    </div>
                  ) : col.items.map((ticket) => {
                    const TipoIcon = TIPO_CONFIG[ticket.tipo]?.icon ?? AlertTriangle;
                    const tipoColor = TIPO_CONFIG[ticket.tipo]?.color ?? "var(--rise-fg-3)";
                    const priorColor = PRIORIDADE_CONFIG[ticket.prioridade]?.color ?? "var(--rise-fg-3)";
                    return (
                      <div
                        key={ticket.id}
                        onClick={() => setDetalhe(ticket)}
                        className="bg-rise-surface border border-rise-line-2 rounded-[12px] p-4 hover:border-rise-line-3 hover:bg-rise-hover transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <TipoIcon size={13} style={{ color: tipoColor }} />
                            <span className="text-[10px] font-semibold" style={{ color: tipoColor }}>
                              {TIPO_CONFIG[ticket.tipo]?.label}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: `${tint(priorColor, 0x20)}`, color: priorColor }}>
                            {PRIORIDADE_CONFIG[ticket.prioridade]?.label}
                          </span>
                        </div>

                        {ticket.origem === "publico" && (
                          <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-info/15 text-info mb-1.5">
                            Externo{ticket.protocolo ? ` · ${ticket.protocolo}` : ""}
                          </span>
                        )}
                        <h4 className="text-rise-fg text-[13px] font-semibold leading-snug mb-2 line-clamp-2">
                          {ticket.titulo}
                        </h4>

                        <div className="flex items-center justify-between pt-2 border-t border-rise-raised">
                          <span className="text-rise-fg-3 text-[10px]">
                            {ticket.responsavel?.nome?.split(" ")[0]
                              ?? (ticket.origem === "publico" && ticket.solicitante_nome ? `de ${ticket.solicitante_nome.split(" ")[0]}` : "Sem responsável")}
                          </span>
                          <span className="text-rise-fg-3 text-[10px]">{fmtData(ticket.criado_em)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

      {/* Modal: Novo Ticket */}
      {modalAberto && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[520px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-rise-fg text-[18px] font-semibold">Novo Ticket</h2>
              <button onClick={() => setModalAberto(false)} className="text-rise-fg-4 hover:text-rise-fg transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Título *</label>
                <input
                  value={form.titulo}
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                  placeholder="Descreva o problema ou solicitação"
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Tipo</label>
                  <select value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as TicketDB["tipo"] }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    {Object.entries(TIPO_CONFIG).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Prioridade</label>
                  <select value={form.prioridade} onChange={(e) => setForm((f) => ({ ...f, prioridade: e.target.value as TicketDB["prioridade"] }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    {Object.entries(PRIORIDADE_CONFIG).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Departamento</label>
                  <select value={form.departamento_id} onChange={(e) => setForm((f) => ({ ...f, departamento_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Responsável</label>
                  <select value={form.responsavel_id} onChange={(e) => setForm((f) => ({ ...f, responsavel_id: e.target.value }))}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25">
                    <option value="">Nenhum</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Prazo</label>
                <input type="date" value={form.prazo} onChange={(e) => setForm((f) => ({ ...f, prazo: e.target.value }))}
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25" />
              </div>

              <div>
                <label className="text-rise-fg-2 text-[12px] mb-1.5 block">Descrição</label>
                <textarea
                  value={form.descricao}
                  onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                  rows={3}
                  placeholder="Contexto adicional..."
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[13px] resize-none focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setModalAberto(false)}
                className="flex-1 bg-rise-raised border border-rise-line text-rise-fg-2 py-2.5 rounded-lg text-[14px] hover:text-rise-fg transition-colors">
                Cancelar
              </button>
              <button onClick={handleCriar} disabled={!form.titulo.trim() || salvando}
                className="flex-1 bg-inverse text-on-inverse py-2.5 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {salvando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {salvando ? "Criando..." : "Criar Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}

      {linksAberto && usuario && (
        <LinksPublicosModal departamentos={departamentos} usuarioId={usuario.id} onFechar={() => setLinksAberto(false)} />
      )}

      {/* Modal: Detalhe do Ticket */}
      {detalhe && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[560px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            <div className="flex items-start justify-between mb-5">
              <div className="flex items-center gap-2">
                {(() => { const TipoIcon = TIPO_CONFIG[detalhe.tipo]?.icon ?? AlertTriangle; return <TipoIcon size={16} style={{ color: TIPO_CONFIG[detalhe.tipo]?.color }} />; })()}
                <span className="text-[12px] font-semibold" style={{ color: TIPO_CONFIG[detalhe.tipo]?.color }}>
                  {TIPO_CONFIG[detalhe.tipo]?.label}
                </span>
              </div>
              <button onClick={() => setDetalhe(null)} className="text-rise-fg-4 hover:text-rise-fg transition-colors">
                <X size={20} />
              </button>
            </div>

            <h2 className="text-rise-fg text-[18px] font-semibold mb-4">{detalhe.titulo}</h2>

            {detalhe.descricao && (
              <p className="text-rise-fg-2 text-[14px] leading-relaxed mb-5 bg-rise-surface rounded-xl p-4 whitespace-pre-wrap">
                {detalhe.descricao}
              </p>
            )}

            {detalhe.origem === "publico" && (
              <div className="bg-info/10 border border-info/25 rounded-xl p-3 mb-5 text-[13px]">
                <p className="text-info text-[11px] font-semibold mb-1">
                  Solicitação externa{detalhe.protocolo ? ` · protocolo ${detalhe.protocolo}` : ""}
                </p>
                <p className="text-rise-fg font-semibold">{detalhe.solicitante_nome ?? "—"}</p>
                {detalhe.solicitante_email && (
                  <a href={`mailto:${detalhe.solicitante_email}?subject=${encodeURIComponent(`[${detalhe.protocolo ?? "RiseOS"}] ${detalhe.titulo}`)}`}
                    className="text-brand hover:underline">
                    {detalhe.solicitante_email}
                  </a>
                )}
              </div>
            )}

            <AnexosTicket ticketId={detalhe.id} />

            <div className="grid grid-cols-2 gap-3 mb-5 text-[13px]">
              {[
                { label: "Status",      value: STATUS_CONFIG[detalhe.status]?.label,          color: STATUS_CONFIG[detalhe.status]?.color },
                { label: "Prioridade",  value: PRIORIDADE_CONFIG[detalhe.prioridade]?.label,  color: PRIORIDADE_CONFIG[detalhe.prioridade]?.color },
                { label: "Responsável", value: detalhe.responsavel?.nome ?? "—",              color: "var(--rise-fg)" },
                { label: "Aberto em",   value: fmtData(detalhe.criado_em),                   color: "var(--rise-fg-3)" },
              ].map((row) => (
                <div key={row.label} className="bg-rise-surface rounded-xl p-3">
                  <p className="text-rise-fg-3 text-[11px] mb-1">{row.label}</p>
                  <p className="font-semibold" style={{ color: row.color }}>{row.value}</p>
                </div>
              ))}
            </div>

            {/* Fluxo de status */}
            <div className="flex items-center gap-1 mb-5 overflow-x-auto">
              {STATUS_FLOW.map((s, i) => {
                const current = STATUS_FLOW.indexOf(detalhe.status);
                const done = i <= current;
                return (
                  <div key={s} className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${done ? "" : "opacity-30"}`}
                      style={{ backgroundColor: STATUS_CONFIG[s].color }} />
                    <span className={`text-[10px] whitespace-nowrap ${done ? "text-rise-fg-2" : "text-rise-fg-4"}`}>
                      {STATUS_CONFIG[s].label}
                    </span>
                    {i < STATUS_FLOW.length - 1 && <ChevronRight size={10} className="text-rise-fg-4" />}
                  </div>
                );
              })}
            </div>

            {(usuario?.isAdmin || (detalhe.departamento_id && podeEditar(detalhe.departamento_id))) && (
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm("Mandar este ticket para a lixeira? Dá para restaurar depois em Lixeira.")) return;
                  try {
                    await moverParaLixeira("ticket", detalhe.id);
                    setTickets((l) => l.filter((t) => t.id !== detalhe.id));
                    setDetalhe(null);
                  } catch (e) {
                    window.alert(`Não foi possível excluir: ${(e as { message?: string })?.message ?? "erro desconhecido"}`);
                  }
                }}
                className="mb-3 inline-flex items-center gap-1.5 text-rise-fg-3 hover:text-neg text-[12px] font-semibold"
              >
                <Trash2 size={13} /> Mandar para a lixeira
              </button>
            )}
            <div className="flex gap-3">
              {detalhe.status !== "fechado" && detalhe.status !== "resolvido" && (
                <button onClick={() => avancarStatus(detalhe)}
                  className="flex-1 bg-info/15 border border-info/30 text-info py-2.5 rounded-lg text-[13px] font-semibold hover:bg-info/25 transition-colors flex items-center justify-center gap-2">
                  <ChevronRight size={15} />
                  Avançar Status
                </button>
              )}
              {(detalhe.status === "resolvido" || detalhe.status === "em_progresso") && (
                <button onClick={() => handleFechar(detalhe.id)}
                  className="flex-1 bg-pos/15 border border-pos/30 text-pos py-2.5 rounded-lg text-[13px] font-semibold hover:bg-pos/25 transition-colors flex items-center justify-center gap-2">
                  <CheckCircle2 size={15} />
                  Fechar Ticket
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Pagina>
  );
}
