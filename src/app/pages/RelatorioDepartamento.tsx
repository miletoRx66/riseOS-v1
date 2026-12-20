import { tint } from "../../lib/cor";
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";
import { getDepartamentosComStats, type DepartamentoComStats } from "../../lib/services/departamentos";
import { getTarefas, type TarefaDB } from "../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../lib/services/okrs";
import { ArrowLeft, TrendingUp, Users, FileText, CheckCircle2, Clock, Target, Download } from "lucide-react";
import { exportarRelatorioDepartamento } from "../utils/pdfGenerator";
import { concluidasPorMes } from "../../lib/indicadoresTarefas";
import { paraData } from "../../lib/format";
import { useTituloPagina } from "../context/TituloPaginaContext";

export default function RelatorioDepartamento() {
  const { id } = useParams<{ id: string }>();
  const [dept, setDept] = useState<DepartamentoComStats | null>(null);
  useTituloPagina(dept?.nome);
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      getDepartamentosComStats(),
      getTarefas({ departamento_id: id }),
      getOkrs(id),
    ])
      .then(([depts, t, o]) => {
        setDept(depts.find((d) => d.id === id) ?? null);
        setTarefas(t);
        setOkrs(o);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleExportar = () => {
    if (!id || !dept) return;
    setExportando(true);
    setTimeout(() => {
      exportarRelatorioDepartamento(id, dept, tarefas, okrs);
      setExportando(false);
    }, 500);
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2 text-[16px]">Carregando...</p>
      </div>
    );
  }

  if (!dept) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-semibold text-rise-fg text-[24px] mb-4">
            Departamento não encontrado
          </h1>
          <Link
            to="/relatorios"
            className="text-brand hover:underline font-medium"
          >
            Voltar para Relatórios
          </Link>
        </div>
      </div>
    );
  }

  const completedTasks = tarefas.filter((t) => t.status === "concluido").length;
  const inProgressTasks = tarefas.filter((t) => t.status === "em-andamento").length;
  const plannedTasks = tarefas.filter((t) => t.status === "planejamento").length;
  const completionRate = tarefas.length > 0 ? ((completedTasks / tarefas.length) * 100).toFixed(1) : "0";

  // Principal OKR para exibição (primeiro da lista)
  const principalOkr = okrs[0] ?? null;

  // Tarefas concluídas por mês (dados reais, campo concluido_em)
  const monthlyTrend = concluidasPorMes(tarefas, 6);
  const maxTrend = Math.max(1, ...monthlyTrend.map((p) => p.valor));

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/relatorios"
            className="inline-flex items-center gap-2 text-rise-fg-2 hover:text-brand font-medium text-[14px] mb-4 transition-colors"
          >
            <ArrowLeft size={16} />
            Voltar para Relatórios
          </Link>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(dept.cor, 0x20)}`, color: dept.cor }}
              >
                <span className="font-semibold text-[24px]">
                  {dept.nome[0]}
                </span>
              </div>
              <div>
                <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em]">
                  Relatório - {dept.nome}
                </h1>
                <p className="text-rise-fg-2 text-[14px]">
                  Análise detalhada de performance e métricas
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-3">
              <div className="text-right">
                <p className="font-normal text-rise-fg-2 text-[12px] mb-1">
                  Período de análise
                </p>
                <p className="font-semibold text-rise-fg text-[16px]">
                  Último mês
                </p>
              </div>
              <button
                onClick={handleExportar}
                disabled={exportando}
                className="bg-inverse text-on-inverse h-10 px-4 rounded-[10px] font-semibold text-[14px] flex items-center gap-2 hover:bg-inverse-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download size={18} />
                {exportando ? "Gerando PDF..." : "Exportar Relatório"}
              </button>
            </div>
          </div>
        </div>

        {/* Métricas Principais */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(dept.cor, 0x15)}` }}
              >
                <Users size={20} style={{ color: dept.cor }} />
              </div>
              <p className="font-medium text-rise-fg-2 text-[14px]">
                Membros
              </p>
            </div>
            <p className="font-semibold text-rise-fg text-[28px]">
              {dept.membros}
            </p>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(dept.cor, 0x15)}` }}
              >
                <CheckCircle2 size={20} style={{ color: dept.cor }} />
              </div>
              <p className="font-medium text-rise-fg-2 text-[14px]">
                Taxa de Conclusão
              </p>
            </div>
            <p className="font-semibold text-rise-fg text-[28px] mb-1">
              {completionRate}%
            </p>
            <div className="flex items-center gap-1 text-pos">
              <TrendingUp size={14} />
              <span className="font-normal text-[12px]">
                +8% vs mês anterior
              </span>
            </div>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(dept.cor, 0x15)}` }}
              >
                <Clock size={20} style={{ color: dept.cor }} />
              </div>
              <p className="font-medium text-rise-fg-2 text-[14px]">
                Tarefas Ativas
              </p>
            </div>
            <p className="font-semibold text-rise-fg text-[28px]">
              {tarefas.length - completedTasks}
            </p>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(dept.cor, 0x15)}` }}
              >
                <FileText size={20} style={{ color: dept.cor }} />
              </div>
              <p className="font-medium text-rise-fg-2 text-[14px]">
                Documentos
              </p>
            </div>
            <p className="font-semibold text-rise-fg text-[28px]">
              {dept.documentos}
            </p>
          </div>
        </div>

        {/* OKR Principal e Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* OKR Principal */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-6 flex items-center gap-2">
              <Target size={20} style={{ color: dept.cor }} />
              OKR Principal
            </h2>
            {principalOkr ? (
              <>
                <div className="mb-6">
                  <p className="font-normal text-rise-fg-2 text-[14px] mb-2">
                    Objetivo
                  </p>
                  <p className="font-semibold text-rise-fg text-[20px] mb-4">
                    {principalOkr.titulo}
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-rise-raised rounded-full h-3">
                      <div
                        className="h-3 rounded-full transition-colors"
                        style={{
                          width: `${principalOkr.progresso}%`,
                          backgroundColor: dept.cor,
                        }}
                      />
                    </div>
                    <span className="font-semibold text-rise-fg text-[18px]">
                      {principalOkr.progresso}%
                    </span>
                  </div>
                </div>
                {principalOkr.key_results && principalOkr.key_results.length > 0 && (
                  <div className="space-y-4">
                    <p className="font-medium text-rise-fg-2 text-[12px] uppercase tracking-wider">
                      Key Results
                    </p>
                    {principalOkr.key_results.map((kr) => (
                      <div key={kr.id} className="border-l-2 pl-4" style={{ borderColor: dept.cor }}>
                        <p className="font-medium text-rise-fg text-[14px] mb-2">
                          {kr.descricao}
                        </p>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-normal text-rise-fg-2 text-[12px]">
                            {kr.valor_atual} / {kr.valor_meta} {kr.unidade}
                          </span>
                          <span className="font-semibold text-rise-fg text-[12px]">
                            {kr.progresso}%
                          </span>
                        </div>
                        <div className="w-full bg-rise-raised rounded-full h-1.5">
                          <div
                            className="h-1.5 rounded-full"
                            style={{
                              width: `${kr.progresso}%`,
                              backgroundColor: dept.cor,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-rise-fg-3 font-normal text-[14px]">
                Nenhum OKR cadastrado para este departamento.
              </p>
            )}
          </div>

          {/* Distribuição de Status */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-6">
              Status das Tarefas
            </h2>
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-info" />
                    <span className="font-normal text-rise-fg-2 text-[14px]">
                      Planejamento
                    </span>
                  </div>
                  <span className="font-semibold text-rise-fg text-[14px]">
                    {plannedTasks} tarefas
                  </span>
                </div>
                <div className="w-full bg-rise-raised rounded-full h-2">
                  <div
                    className="bg-info h-2 rounded-full"
                    style={{ width: tarefas.length > 0 ? `${(plannedTasks / tarefas.length) * 100}%` : "0%" }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-pos" />
                    <span className="font-normal text-rise-fg-2 text-[14px]">
                      Em Andamento
                    </span>
                  </div>
                  <span className="font-semibold text-rise-fg text-[14px]">
                    {inProgressTasks} tarefas
                  </span>
                </div>
                <div className="w-full bg-rise-raised rounded-full h-2">
                  <div
                    className="bg-pos h-2 rounded-full"
                    style={{ width: tarefas.length > 0 ? `${(inProgressTasks / tarefas.length) * 100}%` : "0%" }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-rise-fg-3" />
                    <span className="font-normal text-rise-fg-2 text-[14px]">
                      Concluído
                    </span>
                  </div>
                  <span className="font-semibold text-rise-fg text-[14px]">
                    {completedTasks} tarefas
                  </span>
                </div>
                <div className="w-full bg-rise-raised rounded-full h-2">
                  <div
                    className="bg-rise-fg-3 h-2 rounded-full"
                    style={{ width: tarefas.length > 0 ? `${(completedTasks / tarefas.length) * 100}%` : "0%" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tendência Mensal */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 mb-8">
          <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-6">
            Tarefas concluídas por mês (6 meses)
          </h2>
          <div className="flex items-end gap-4 h-[200px]">
            {monthlyTrend.map((item) => (
              <div key={item.chave} className="flex-1 flex flex-col items-center h-full">
                <div className="flex-1 flex items-end w-full">
                  <div
                    className="w-full rounded-t transition-colors hover:opacity-80"
                    style={{
                      height: `${(item.valor / maxTrend) * 100}%`,
                      minHeight: item.valor > 0 ? 4 : 0,
                      backgroundColor: item.atual ? dept.cor : `${tint(dept.cor, 0x40)}`,
                    }}
                  />
                </div>
                <p className="font-medium text-rise-fg-2 text-[12px] mt-2">
                  {item.mes}
                </p>
                <p className="font-semibold text-rise-fg text-[11px]">
                  {item.valor}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Tarefas Recentes */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
          <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-6">
            Tarefas Recentes
          </h2>
          {tarefas.length > 0 ? (
            <div className="space-y-3">
              {tarefas.slice(0, 5).map((tarefa) => (
                <Link
                  key={tarefa.id}
                  to={`/tarefas/${tarefa.id}`}
                  className="flex items-center justify-between p-4 border border-rise-line rounded-lg hover:border-rise-line-3 hover:bg-rise-raised transition-colors group"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor:
                          tarefa.status === "concluido"
                            ? "var(--rise-fg-3)"
                            : tarefa.status === "em-andamento"
                            ? "var(--rise-pos)"
                            : "var(--rise-info)",
                      }}
                    />
                    <div className="flex-1">
                      <h3 className="font-medium text-rise-fg text-[14px] group-hover:text-brand transition-colors">
                        {tarefa.titulo}
                      </h3>
                      <p className="font-normal text-rise-fg-2 text-[12px] mt-1">
                        {tarefa.responsavel?.nome ?? "—"} • Prazo:{" "}
                        {tarefa.prazo ? paraData(tarefa.prazo).toLocaleDateString("pt-BR") : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span
                      className={`inline-flex items-center h-[22px] px-2 rounded-[6px] text-[11px] font-semibold ${
                        tarefa.prioridade === "alta"
                          ? "bg-neg/20 text-neg"
                          : tarefa.prioridade === "media"
                          ? "bg-warn/20 text-warn"
                          : "bg-info/20 text-info"
                      }`}
                    >
                      {tarefa.prioridade === "alta" ? "Alta" : tarefa.prioridade === "media" ? "Média" : "Baixa"}
                    </span>
                    <div className="w-16">
                      <div className="flex items-center justify-end gap-1 mb-1">
                        <span className="font-semibold text-rise-fg text-[12px]">
                          {tarefa.progresso ?? 0}%
                        </span>
                      </div>
                      <div className="w-full bg-rise-raised rounded-full h-1">
                        <div
                          className="h-1 rounded-full"
                          style={{ width: `${tarefa.progresso ?? 0}%`, backgroundColor: dept.cor }}
                        />
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-rise-fg-3 font-normal text-[14px]">
              Nenhuma tarefa encontrada.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
