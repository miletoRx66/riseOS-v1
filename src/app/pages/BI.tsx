import { tint } from "../../lib/cor";
import { useState, useEffect } from "react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, Line,
  ResponsiveContainer, CartesianGrid, Cell, ReferenceLine,
} from "recharts";
import {
  TrendingUp, TrendingDown, Users, CheckCircle2,
  Target, DollarSign, RefreshCw, ArrowLeftRight, Sparkles, AlertTriangle,
} from "lucide-react";

import { getDepartamentosComStats, type DepartamentoComStats } from "../../lib/services/departamentos";
import { getTarefas, type TarefaDB } from "../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../lib/services/okrs";
import { getSnapshots, getProdutos, type FinSnapshot, type FinProduto } from "../../lib/services/financeiro";
import { competenciaValida, rankingProdutos, rotuloCompetencia, serieAUM, type PontoAUM } from "../../lib/bi";

// ── Formatters ────────────────────────────────────────────────────────────────

function fmtBRL(v: number): string {
  const s = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${s}R$ ${(a / 1_000_000).toFixed(1)}M`;
  if (a >= 1_000) return `${s}R$ ${(a / 1_000).toFixed(0)}K`;
  return `${s}R$ ${a.toFixed(0)}`;
}

function fmtPct(v: number): string {
  return `${v.toFixed(1)}%`;
}

function fmtVar(v: number | null): string {
  if (v === null) return "—";
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
}

// ── Tooltips ──────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TooltipAUM({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p: PontoAUM = payload[0].payload;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px] min-w-[200px]">
      <p className="text-rise-fg font-semibold mb-2">{rotuloCompetencia(p.competencia, true)}</p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">AUM</span><span className="text-brand">{fmtBRL(p.aum)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Capital investido</span><span className="text-info">{fmtBRL(p.investido)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Rentabilidade acumulada</span><span className={p.rentabilidade >= 0 ? "text-pos" : "text-neg"}>{fmtBRL(p.rentabilidade)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Variação no mês</span><span className="text-rise-fg-2">{fmtVar(p.variacaoPct)}</span></p>
      <p className="text-rise-fg-3 mt-2">
        {p.produtos} produto{p.produtos !== 1 ? "s" : ""}
        {p.estimados > 0 && ` · ${p.estimados} sem lançamento (último valor)`}
      </p>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TooltipCaptacao({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p: PontoAUM = payload[0].payload;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px] min-w-[180px]">
      <p className="text-rise-fg font-semibold mb-2">{rotuloCompetencia(p.competencia, true)}</p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Aportes</span><span className="text-pos">{fmtBRL(p.aportesMes ?? 0)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Resgates</span><span className="text-neg">{fmtBRL(p.resgatesMes ?? 0)}</span></p>
      <p className="flex justify-between gap-4 mt-1 pt-1 border-t border-rise-line"><span className="text-rise-fg-2">Captação líquida</span><span className={(p.captacaoLiquida ?? 0) >= 0 ? "text-pos" : "text-neg"}>{fmtBRL(p.captacaoLiquida ?? 0)}</span></p>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TooltipPct({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px]">
      <p className="text-rise-fg-2 mb-1">{label}</p>
      <p style={{ color: payload[0]?.color }}>{fmtPct(payload[0]?.value ?? 0)}</p>
    </div>
  );
}

function CartaoKpi({ icone, cor, rotulo, valor, valorCls = "text-rise-fg", apoio, selo }: {
  icone: React.ReactNode; cor: string; rotulo: string; valor: string; valorCls?: string; apoio: React.ReactNode; selo?: React.ReactNode;
}) {
  return (
    <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${cor}`}>{icone}</div>
        {selo}
      </div>
      <p className="text-rise-fg-3 text-[12px] mb-1">{rotulo}</p>
      <p className={`text-[26px] font-semibold leading-tight ${valorCls}`}>{valor}</p>
      <p className="text-rise-fg-3 text-[11px] mt-1">{apoio}</p>
    </div>
  );
}

function SeloVariacao({ v, sufixo = "no mês" }: { v: number | null; sufixo?: string }) {
  if (v === null) return null;
  const Icone = v >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`flex items-center gap-1 text-[12px] ${v >= 0 ? "text-pos" : "text-neg"}`}>
      <Icone size={12} />{fmtVar(v)} {sufixo}
    </span>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function BI() {
  const [loading, setLoading] = useState(true);
  const [departamentos, setDepartamentos] = useState<DepartamentoComStats[]>([]);
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [snapshots, setSnapshots] = useState<FinSnapshot[]>([]);
  const [produtos, setProdutos] = useState<FinProduto[]>([]);
  const [atualizadoEm, setAtualizadoEm] = useState("");

  useEffect(() => {
    Promise.all([
      getDepartamentosComStats(),
      getTarefas(),
      getOkrs(),
      getSnapshots(),
      getProdutos(),
    ]).then(([d, t, o, s, p]) => {
      setDepartamentos(d);
      setTarefas(t);
      setOkrs(o);
      setSnapshots(s);
      setProdutos(p);
      setAtualizadoEm(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  // ── AUM ──────────────────────────────────────────────────────────────────────

  const serie = serieAUM(snapshots);
  const ultimo = serie.at(-1);
  const primeiro = serie[0];
  const invalidos = snapshots.filter((s) => !competenciaValida(s.competencia)).length;
  const crescimentoPeriodo = ultimo && primeiro && serie.length > 1 && primeiro.aum !== 0
    ? ((ultimo.aum - primeiro.aum) / Math.abs(primeiro.aum)) * 100 : null;
  const captacaoPeriodo = serie.reduce((t, p) => t + (p.captacaoLiquida ?? 0), 0);
  const rentabPct = ultimo && ultimo.aum !== 0 ? (ultimo.rentabilidade / ultimo.aum) * 100 : 0;
  const serieFluxo = serie.filter((p) => p.captacaoLiquida !== null);

  const nomeProduto = (id: string) => produtos.find((p) => p.id === id)?.nome ?? id.slice(0, 8);
  const corProduto = (id: string) => produtos.find((p) => p.id === id)?.cor ?? "var(--rise-brand)";
  const ranking = ultimo ? rankingProdutos(snapshots, ultimo.competencia) : [];
  const top3 = ranking.slice(0, 3).reduce((t, r) => t + r.participacao, 0);

  // Tarefas
  const totalTarefas = tarefas.length;
  const tarefasConcluidas = tarefas.filter((t) => t.status === "concluido").length;
  const eficienciaOps = totalTarefas > 0 ? (tarefasConcluidas / totalTarefas) * 100 : 0;

  // OKRs
  const okrScore = okrs.length > 0
    ? okrs.reduce((sum, o) => sum + (o.progresso ?? 0), 0) / okrs.length
    : 0;

  // ── Por departamento ──────────────────────────────────────────────────────────

  const deptData = departamentos.map((dept) => {
    const deptTarefas = tarefas.filter((t) => t.departamento_id === dept.id);
    const deptConcluidas = deptTarefas.filter((t) => t.status === "concluido").length;
    const taskPct = deptTarefas.length > 0 ? (deptConcluidas / deptTarefas.length) * 100 : 0;

    const deptOkrs = okrs.filter((o) => o.departamento_id === dept.id);
    const okrPct = deptOkrs.length > 0
      ? deptOkrs.reduce((s, o) => s + (o.progresso ?? 0), 0) / deptOkrs.length
      : 0;

    const score = Math.round(okrPct * 0.55 + taskPct * 0.45);

    return {
      id: dept.id,
      nome: dept.nome.length > 10 ? dept.nome.slice(0, 10) : dept.nome,
      nomeCompleto: dept.nome,
      cor: dept.cor,
      membros: dept.membros,
      taskPct,
      okrPct,
      score,
      tarefasTotal: deptTarefas.length,
      tarefasConcluidas: deptConcluidas,
      okrsTotal: okrs.filter((o) => o.departamento_id === dept.id).length,
    };
  }).sort((a, b) => b.score - a.score);

  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <p className="text-rise-fg-2 text-[14px]">Carregando painel executivo...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap mb-8">
          <div>
            <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em] mb-1">BI integrado</h1>
            <p className="text-rise-fg-2 text-[14px]">
              Painel executivo — AUM, captação, OKRs e operações da Rise
            </p>
          </div>
          <div className="flex items-center gap-2 text-rise-fg-3 text-[13px] mt-2">
            <RefreshCw size={14} />
            <span>Atualizado às {atualizadoEm}</span>
          </div>
        </div>

        {invalidos > 0 && (
          <div className="mb-6 flex items-start gap-2 rounded-[10px] border border-warn/40 bg-warn/10 px-4 py-3 text-rise-fg-2 text-[13px]">
            <AlertTriangle size={15} className="text-warn flex-shrink-0 mt-0.5" />
            {invalidos} lançamento{invalidos > 1 ? "s" : ""} de AUM com competência fora do formato mês/ano {invalidos > 1 ? "foram ignorados" : "foi ignorado"} nestes números. Corrija no Financeiro.
          </div>
        )}

        {/* KPIs financeiros */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
          <CartaoKpi
            icone={<DollarSign size={20} className="text-brand" />} cor="bg-brand/10"
            rotulo={`AUM consolidado${ultimo ? ` · ${rotuloCompetencia(ultimo.competencia, true)}` : ""}`}
            valor={fmtBRL(ultimo?.aum ?? 0)}
            selo={<SeloVariacao v={ultimo?.variacaoPct ?? null} />}
            apoio={ultimo ? `${ultimo.produtos} produto${ultimo.produtos !== 1 ? "s" : ""} com lançamento` : "Sem lançamentos de AUM"}
          />
          <CartaoKpi
            icone={<ArrowLeftRight size={20} className="text-info" />} cor="bg-info/10"
            rotulo="Captação líquida no mês"
            valor={ultimo?.captacaoLiquida != null ? fmtBRL(ultimo.captacaoLiquida) : "—"}
            valorCls={(ultimo?.captacaoLiquida ?? 0) >= 0 ? "text-pos" : "text-neg"}
            apoio={ultimo?.captacaoLiquida != null
              ? `Aportes ${fmtBRL(ultimo.aportesMes ?? 0)} · resgates ${fmtBRL(ultimo.resgatesMes ?? 0)}`
              : "Precisa de dois meses lançados"}
          />
          <CartaoKpi
            icone={<Sparkles size={20} className="text-pos" />} cor="bg-pos/10"
            rotulo="Rentabilidade acumulada"
            valor={fmtBRL(ultimo?.rentabilidade ?? 0)}
            valorCls={(ultimo?.rentabilidade ?? 0) >= 0 ? "text-pos" : "text-neg"}
            apoio={`${fmtPct(rentabPct)} do AUM · AUM − capital investido`}
          />
          <CartaoKpi
            icone={<TrendingUp size={20} className="text-s4" />} cor="bg-s4/10"
            rotulo={primeiro && serie.length > 1 ? `Crescimento desde ${rotuloCompetencia(primeiro.competencia)}` : "Crescimento no período"}
            valor={fmtVar(crescimentoPeriodo)}
            valorCls={(crescimentoPeriodo ?? 0) >= 0 ? "text-pos" : "text-neg"}
            apoio={serie.length > 1 ? `Captação líquida no período: ${fmtBRL(captacaoPeriodo)}` : "Precisa de dois meses lançados"}
          />
        </div>

        {/* KPIs operacionais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <CartaoKpi
            icone={<CheckCircle2 size={20} className="text-pos" />} cor="bg-pos/10"
            rotulo="Eficiência operacional" valor={fmtPct(eficienciaOps)}
            apoio={`${tarefasConcluidas}/${totalTarefas} tarefas concluídas`}
          />
          <CartaoKpi
            icone={<Target size={20} className="text-s4" />} cor="bg-s4/10"
            rotulo="OKR score médio" valor={fmtPct(okrScore)}
            apoio={`${okrs.length} OKRs cadastrados`}
          />
        </div>

        {/* AUM: evolução + produtos */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2 bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
              <div>
                <h2 className="text-rise-fg text-[16px] font-semibold">Evolução do AUM</h2>
                <p className="text-rise-fg-3 text-[12px] mt-0.5">AUM e capital investido por mês · a distância entre as linhas é a rentabilidade</p>
              </div>
              <span className="text-brand text-[12px] font-semibold bg-brand/10 px-2.5 py-1 rounded-full">
                {serie.length} {serie.length === 1 ? "mês" : "meses"}
              </span>
            </div>
            {serie.length >= 2 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={serie} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradAUM" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--rise-brand)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="var(--rise-brand)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--rise-line)" />
                  <XAxis dataKey="label" tick={{ fill: "var(--rise-fg-3)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => fmtBRL(v)} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} axisLine={false} tickLine={false} width={80} />
                  <Tooltip content={<TooltipAUM />} />
                  <Area type="monotone" dataKey="aum" name="AUM" stroke="var(--rise-brand)" strokeWidth={2} fill="url(#gradAUM)" dot={{ fill: "var(--rise-brand)", r: 3 }} />
                  <Line type="monotone" dataKey="investido" name="Capital investido" stroke="var(--rise-info)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[240px] flex flex-col items-center justify-center gap-3 text-center">
                <p className="text-rise-fg-3 text-[14px]">Lance o AUM de pelo menos dois meses no Financeiro para ver a evolução.</p>
              </div>
            )}
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <h2 className="text-rise-fg text-[16px] font-semibold mb-1">AUM por produto</h2>
            <p className="text-rise-fg-3 text-[12px] mb-5">
              {ultimo ? `${rotuloCompetencia(ultimo.competencia, true)} · top 3 concentram ${fmtPct(top3)}` : "Sem dados"}
            </p>
            {ranking.length === 0 ? (
              <p className="text-rise-fg-3 text-[13px] text-center mt-8">Nenhum dado disponível</p>
            ) : (
              <div className="space-y-4">
                {ranking.slice(0, 6).map((p, i) => (
                  <div key={p.produto_id}>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-rise-fg-3 text-[11px] w-4 flex-shrink-0">{i + 1}.</span>
                        <span className="text-rise-fg text-[13px] font-medium truncate" title={nomeProduto(p.produto_id)}>{nomeProduto(p.produto_id)}</span>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-rise-fg text-[12px] font-semibold">{fmtBRL(p.aum)}</span>
                        <span className="text-rise-fg-3 text-[10px] ml-1.5">{fmtPct(p.participacao)}</span>
                        {p.variacaoPct !== null && (
                          <span className={`text-[10px] ml-1.5 ${p.variacaoPct >= 0 ? "text-pos" : "text-neg"}`}>{fmtVar(p.variacaoPct)}</span>
                        )}
                      </div>
                    </div>
                    <div className="w-full bg-rise-raised rounded-full h-1.5">
                      <div className="h-1.5 rounded-full" style={{ width: `${Math.max(0, Math.min(100, p.participacao))}%`, backgroundColor: corProduto(p.produto_id) }} />
                    </div>
                  </div>
                ))}
                {ranking.length > 6 && (
                  <p className="text-rise-fg-3 text-[11px]">+ {ranking.length - 6} produto{ranking.length - 6 > 1 ? "s" : ""}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Captação líquida mensal */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 mb-6">
          <div className="mb-6">
            <h2 className="text-rise-fg text-[16px] font-semibold">Captação líquida mensal</h2>
            <p className="text-rise-fg-3 text-[12px] mt-0.5">Aportes − resgates de cada mês (diferença dos acumulados lançados no Financeiro)</p>
          </div>
          {serieFluxo.length === 0 ? (
            <p className="text-rise-fg-3 text-[13px] text-center py-10">Precisa de pelo menos dois meses lançados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={serieFluxo} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--rise-line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--rise-fg-3)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => fmtBRL(v)} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} axisLine={false} tickLine={false} width={80} />
                <ReferenceLine y={0} stroke="var(--rise-line-3)" />
                <Tooltip content={<TooltipCaptacao />} cursor={{ fill: "var(--rise-raised)" }} />
                <Bar dataKey="captacaoLiquida" name="Captação líquida" radius={[4, 4, 4, 4]} maxBarSize={40}>
                  {serieFluxo.map((p) => (
                    <Cell key={p.competencia} fill={(p.captacaoLiquida ?? 0) >= 0 ? "var(--rise-pos)" : "var(--rise-neg)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Row 2: OKR por Depto + Task Completion por Depto */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

          {/* OKR Progress por Departamento */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <h2 className="text-rise-fg text-[16px] font-semibold mb-1">OKR Progress por Departamento</h2>
            <p className="text-rise-fg-3 text-[12px] mb-5">Média de progresso dos objetivos</p>
            {deptData.every((d) => d.okrPct === 0) ? (
              <p className="text-rise-fg-3 text-[13px] text-center mt-8">Nenhum OKR cadastrado</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={deptData} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
                  <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="nome" tick={{ fill: "var(--rise-fg-3)", fontSize: 11 }} axisLine={false} tickLine={false} width={70} />
                  <Tooltip content={<TooltipPct />} />
                  <Bar dataKey="okrPct" name="OKR %" radius={[0, 4, 4, 0]} maxBarSize={16}>
                    {deptData.map((d, i) => (
                      <Cell key={i} fill={d.cor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Eficiência de Tarefas por Departamento */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <h2 className="text-rise-fg text-[16px] font-semibold mb-1">Eficiência de Tarefas</h2>
            <p className="text-rise-fg-3 text-[12px] mb-5">% de conclusão por departamento</p>
            {deptData.every((d) => d.tarefasTotal === 0) ? (
              <p className="text-rise-fg-3 text-[13px] text-center mt-8">Nenhuma tarefa cadastrada</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={deptData} margin={{ top: 0, right: 8, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--rise-line)" vertical={false} />
                  <XAxis dataKey="nome" tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} axisLine={false} tickLine={false} angle={-30} textAnchor="end" interval={0} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<TooltipPct />} />
                  <Bar dataKey="taskPct" name="Tarefas %" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {deptData.map((d, i) => (
                      <Cell key={i} fill={d.cor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Ranking Executivo Consolidado */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-rise-fg text-[16px] font-semibold">Ranking Executivo Consolidado</h2>
              <p className="text-rise-fg-3 text-[12px] mt-0.5">Score composto: 55% OKR + 45% eficiência operacional</p>
            </div>
            <div className="flex items-center gap-1.5 text-rise-fg-3 text-[11px]">
              <Users size={13} />
              <span>{departamentos.reduce((s, d) => s + d.membros, 0)} membros no total</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-rise-line-2">
                  <th className="text-left text-rise-fg-4 font-medium pb-3 pr-4 w-6">#</th>
                  <th className="text-left text-rise-fg-4 font-medium pb-3 pr-6">Departamento</th>
                  <th className="text-center text-rise-fg-4 font-medium pb-3 px-4">Membros</th>
                  <th className="text-center text-rise-fg-4 font-medium pb-3 px-4">Tarefas</th>
                  <th className="text-center text-rise-fg-4 font-medium pb-3 px-4">OKR %</th>
                  <th className="text-center text-rise-fg-4 font-medium pb-3 px-4">Tarefas %</th>
                  <th className="text-right text-rise-fg-4 font-medium pb-3 pl-4">Score</th>
                </tr>
              </thead>
              <tbody>
                {deptData.map((d, i) => {
                  const scoreColor = d.score >= 70 ? "var(--rise-pos)" : d.score >= 40 ? "var(--rise-warn)" : "var(--rise-neg)";
                  return (
                    <tr key={d.id} className="border-b border-rise-raised hover:bg-rise-surface transition-colors">
                      <td className="py-3 pr-4 text-rise-fg-4">{i + 1}</td>
                      <td className="py-3 pr-6">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-semibold flex-shrink-0"
                            style={{ backgroundColor: `${tint(d.cor, 0x20)}`, color: d.cor }}>
                            {d.nomeCompleto[0]}
                          </div>
                          <span className="text-rise-fg font-medium">{d.nomeCompleto}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1 text-rise-fg-2">
                          <Users size={12} className="text-rise-fg-4" />
                          {d.membros}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center text-rise-fg-2">
                        {d.tarefasConcluidas}/{d.tarefasTotal}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-rise-raised rounded-full h-1.5">
                            <div className="h-1.5 rounded-full bg-s4" style={{ width: `${d.okrPct}%` }} />
                          </div>
                          <span className="text-rise-fg-2 text-[11px] w-10 text-right">{fmtPct(d.okrPct)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-rise-raised rounded-full h-1.5">
                            <div className="h-1.5 rounded-full bg-pos" style={{ width: `${d.taskPct}%` }} />
                          </div>
                          <span className="text-rise-fg-2 text-[11px] w-10 text-right">{fmtPct(d.taskPct)}</span>
                        </div>
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <span className="font-semibold text-[15px] px-2.5 py-0.5 rounded-lg text-on-inverse"
                          style={{ backgroundColor: scoreColor }}>
                          {d.score}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
