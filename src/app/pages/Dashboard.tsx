import { tint } from "../../lib/cor";
import { useState, useEffect } from "react";
import { estaAtrasada } from "../../lib/indicadoresTarefas";
import { MetricCard } from "../components/common/MetricCard";
import { getTarefas, type TarefaDB } from "../../lib/services/tarefas";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { TaskCard } from "../components/common/TaskCard";
import { FileText, TrendingUp, Building2, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { usuario } = useAuth();
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!usuario) return;
    const filtro = usuario.isAdmin ? {} : { departamento_id: usuario.departamento };
    Promise.all([getTarefas(filtro), getDepartamentos()])
      .then(([t, d]) => {
        setTarefas(t);
        setDepartamentos(d);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [usuario?.id, usuario?.isAdmin, usuario?.departamento]);

  // KPIs calculados a partir de dados reais
  const total = tarefas.length;
  const concluidas = tarefas.filter((t) => t.status === "concluido").length;
  const emAndamento = tarefas.filter((t) => t.status === "em-andamento").length;
  const atrasadas = tarefas.filter((t) => estaAtrasada(t)).length;
  const taxaConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

  const recentTasks = tarefas.filter((t) => t.status === "em-andamento").slice(0, 4);

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 py-6 sm:px-6 sm:py-8 lg:p-8">
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="font-bold text-rise-fg text-[24px] sm:text-[32px] mb-1 sm:mb-2">
            Dashboard
          </h1>
          <p className="font-normal text-rise-fg-2 text-[14px] sm:text-[16px]">
            Visão geral do sistema administrativo Rise
          </p>
        </div>

        {/* KPIs Reais */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard
            title="Total de Tarefas"
            value={loading ? "—" : total}
            variation="Total cadastradas no sistema"
            isPositive={true}
          />
          <MetricCard
            title="Taxa de Conclusão"
            value={loading ? "—" : `${taxaConclusao}%`}
            variation={`${concluidas} de ${total} concluídas`}
            isPositive={taxaConclusao >= 50}
            gradient={true}
          />
          <MetricCard
            title="Em Andamento"
            value={loading ? "—" : emAndamento}
            variation="Tarefas sendo executadas"
            isPositive={true}
          />
          <MetricCard
            title="Atrasadas"
            value={loading ? "—" : atrasadas}
            variation="Prazo vencido e não concluídas"
            isPositive={atrasadas === 0}
          />
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Link
            to="/tarefas"
            className="bg-rise-surface border border-rise-line rounded-lg p-6 hover:border-rise-fg-4 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-pos/20 rounded-lg flex items-center justify-center">
                <TrendingUp size={24} className="text-pos" />
              </div>
              <div>
                <p className="font-medium text-rise-fg-2 text-[14px]">
                  Tarefas Ativas
                </p>
                <p className="font-bold text-rise-fg text-[24px]">
                  {loading ? "—" : tarefas.filter((t) => t.status !== "concluido").length}
                </p>
              </div>
            </div>
          </Link>

          <Link
            to="/tarefas"
            className="bg-rise-surface border border-rise-line rounded-lg p-6 hover:border-rise-fg-4 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-brand/20 rounded-lg flex items-center justify-center">
                <CheckCircle size={24} className="text-brand" />
              </div>
              <div>
                <p className="font-medium text-rise-fg-2 text-[14px]">
                  Concluídas
                </p>
                <p className="font-bold text-rise-fg text-[24px]">
                  {loading ? "—" : concluidas}
                </p>
              </div>
            </div>
          </Link>

          <Link
            to="/departamentos"
            className="bg-rise-surface border border-rise-line rounded-lg p-6 hover:border-rise-fg-4 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-info/20 rounded-lg flex items-center justify-center">
                <Building2 size={24} className="text-info" />
              </div>
              <div>
                <p className="font-medium text-rise-fg-2 text-[14px]">
                  Departamentos
                </p>
                <p className="font-bold text-rise-fg text-[24px]">
                  {loading ? "—" : departamentos.length}
                </p>
              </div>
            </div>
          </Link>
        </div>

        {/* Distribuição por Status */}
        {!loading && total > 0 && (
          <div className="bg-rise-surface border border-rise-line rounded-lg p-6 mb-8">
            <h2 className="font-semibold text-rise-fg text-[18px] mb-4">
              Distribuição por Status
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Planejamento", status: "planejamento", color: "var(--rise-info)", icon: Clock },
                { label: "Em Andamento", status: "em-andamento", color: "var(--rise-pos)", icon: TrendingUp },
                { label: "Concluído", status: "concluido", color: "var(--rise-brand)", icon: CheckCircle },
                { label: "Atrasadas", status: "_atrasadas", color: "var(--rise-neg)", icon: AlertCircle },
              ].map(({ label, status, color, icon: Icon }) => {
                const count = status === "_atrasadas"
                  ? atrasadas
                  : tarefas.filter((t) => t.status === status).length;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={status} className="bg-rise-raised rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Icon size={16} style={{ color }} />
                      <span className="text-rise-fg-2 text-[13px] font-medium">
                        {label}
                      </span>
                    </div>
                    <p className="text-rise-fg text-[24px] font-bold">{count}</p>
                    <div className="mt-2 w-full bg-rise-line rounded-full h-1.5">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                    <p className="text-rise-fg-4 text-[11px] mt-1 font-normal">
                      {pct}% do total
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tarefas em Andamento + Links Rápidos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Tarefas em andamento */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-rise-fg text-[20px]">
                Tarefas em Andamento
              </h2>
              <Link to="/tarefas" className="font-medium text-brand text-[14px] hover:underline">
                Ver todas
              </Link>
            </div>
            {loading ? (
              <div className="bg-rise-surface border border-rise-line rounded-lg p-8 text-center">
                <p className="text-rise-fg-4 text-[14px]">Carregando...</p>
              </div>
            ) : recentTasks.length > 0 ? (
              <div className="space-y-3">
                {recentTasks.map((task) => {
                  const dept = departamentos.find((d) => d.id === task.departamento_id);
                  return (
                    <TaskCard
                      key={task.id}
                      id={task.id}
                      titulo={task.titulo}
                      departamento={dept?.nome ?? task.departamento_id}
                      status={task.status}
                      prioridade={task.prioridade}
                      responsavel={task.responsavel?.nome ?? "—"}
                      prazo={task.prazo ?? ""}
                      descricao={task.descricao ?? undefined}
                      recorrente={!!task.recorrencia_id}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="bg-rise-surface border border-rise-line rounded-lg p-8 text-center">
                <p className="text-rise-fg-4 text-[14px] font-normal">
                  Nenhuma tarefa em andamento
                </p>
              </div>
            )}
          </div>

          {/* Links rápidos / Conteúdos */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-rise-fg text-[20px]">
                Conteúdos em Destaque
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Tarefas", icon: TrendingUp, color: "var(--rise-pos)", to: "/tarefas", desc: "Gerenciar tarefas" },
                { label: "OKRs", icon: CheckCircle, color: "var(--rise-brand)", to: "/okrs", desc: "Objetivos e resultados" },
                { label: "Relatórios", icon: FileText, color: "var(--rise-info)", to: "/relatorios", desc: "Análises e métricas" },
                { label: "Departamentos", icon: Building2, color: "var(--rise-s4)", to: "/departamentos", desc: "Gestão de times" },
              ].map(({ label, icon: Icon, color, to, desc }) => (
                <Link
                  key={label}
                  to={to}
                  className="bg-rise-surface border border-rise-line rounded-lg p-4 hover:border-rise-fg-4 transition-all group"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center mb-3"
                    style={{ backgroundColor: `${tint(color, 0x20)}` }}
                  >
                    <Icon size={20} style={{ color }} />
                  </div>
                  <p className="font-semibold text-rise-fg text-[14px] group-hover:text-brand transition-colors">
                    {label}
                  </p>
                  <p className="text-rise-fg-4 text-[12px] font-normal mt-1">
                    {desc}
                  </p>
                </Link>
              ))}
            </div>

            {/* Governança */}
            <a
              href="https://rise-finance-2.gitbook.io/rise-l-internal/93hIPck7wPVGbXmFrkis"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center gap-3 bg-rise-surface border border-rise-line rounded-lg p-4 hover:border-brand transition-all group"
            >
              <div className="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center text-[20px]">
                📋
              </div>
              <div>
                <p className="font-semibold text-rise-fg text-[14px] group-hover:text-brand transition-colors">
                  Governança
                </p>
                <p className="text-rise-fg-4 text-[12px] font-normal">
                  Documentação interna · GitBook
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
