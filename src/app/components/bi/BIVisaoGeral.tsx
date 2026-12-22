import { tint } from "../../../lib/cor";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Target, Users } from "lucide-react";
import { getDepartamentosComStats, type DepartamentoComStats } from "../../../lib/services/departamentos";
import { getTarefas, type TarefaDB } from "../../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../../lib/services/okrs";
import { CartaoKpi, Carregando, ErroBI, fmtPct } from "./comum";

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

/** Visão geral da empresa: OKRs e execução por departamento, com ranking. */
export function BIVisaoGeral({ onAbrir }: { onAbrir: (departamentoId: string) => void }) {
  const [departamentos, setDepartamentos] = useState<DepartamentoComStats[] | null>(null);
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getDepartamentosComStats(), getTarefas(), getOkrs()])
      .then(([d, t, o]) => { setDepartamentos(d); setTarefas(t); setOkrs(o); })
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, []);

  if (erro) return <ErroBI msg={erro} />;
  if (!departamentos) return <Carregando />;

  const totalTarefas = tarefas.length;
  const tarefasConcluidas = tarefas.filter((t) => t.status === "concluido").length;
  const eficienciaOps = totalTarefas > 0 ? (tarefasConcluidas / totalTarefas) * 100 : 0;
  const okrScore = okrs.length > 0 ? okrs.reduce((sum, o) => sum + (o.progresso ?? 0), 0) / okrs.length : 0;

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

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <CartaoKpi
          icone={<CheckCircle2 size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Eficiência operacional da empresa" valor={fmtPct(eficienciaOps)}
          apoio={`${tarefasConcluidas}/${totalTarefas} tarefas concluídas`}
        />
        <CartaoKpi
          icone={<Target size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo="OKR score médio" valor={fmtPct(okrScore)}
          apoio={`${okrs.length} OKRs cadastrados`}
        />
      </div>

        {/* Row 2: OKR por Depto + Task Completion por Depto */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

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
              <p className="text-rise-fg-3 text-[12px] mt-0.5">Score composto: 55% OKR + 45% eficiência operacional · clique num departamento para abrir o BI dele</p>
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
                    <tr key={d.id} onClick={() => onAbrir(d.id)} title={`Abrir o BI de ${d.nomeCompleto}`} className="border-b border-rise-raised hover:bg-rise-raised cursor-pointer transition-colors">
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

    </section>
  );
}
