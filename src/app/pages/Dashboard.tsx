import { useState, useEffect } from "react";
import { Link } from "react-router";
import { BarChart3, BookOpen, Building2, CheckCircle2, Clock, FileText, Plus, Target, TriangleAlert, ListChecks, ArrowUpRight } from "lucide-react";
import { estaAtrasada } from "../../lib/indicadoresTarefas";
import { getTarefas, type TarefaDB } from "../../lib/services/tarefas";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { TaskCard } from "../components/common/TaskCard";
import { Pagina, CabecalhoPagina, Painel, Kpis, Kpi } from "../components/common/Pagina";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { useAuth } from "../context/AuthContext";
import { botaoPrimarioCls } from "../components/common/estilos";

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
  const ativas = total - concluidas;
  const atrasadas = tarefas.filter((t) => estaAtrasada(t)).length;
  const taxaConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

  const recentTasks = tarefas.filter((t) => t.status === "em-andamento").slice(0, 5);
  const primeiroNome = usuario?.nome?.trim().split(/\s+/)[0];

  const distribuicao = [
    { label: "Planejamento", count: tarefas.filter((t) => t.status === "planejamento").length, cor: "var(--rise-info)" },
    { label: "Em andamento", count: emAndamento, cor: "var(--rise-pos)" },
    { label: "Pausado", count: tarefas.filter((t) => t.status === "pausado").length, cor: "var(--rise-warn)" },
    { label: "Concluído", count: concluidas, cor: "var(--rise-brand)" },
  ];

  const atalhos = [
    { label: "Tarefas", desc: "Gerenciar tarefas", icon: ListChecks, to: "/tarefas" },
    { label: "OKRs", desc: "Objetivos e resultados", icon: Target, to: "/okrs" },
    { label: "BI", desc: "Indicadores por departamento", icon: BarChart3, to: "/bi" },
    { label: "Departamentos", desc: "Gestão de times", icon: Building2, to: "/departamentos" },
  ];

  return (
    <Pagina>
      <CabecalhoPagina
        titulo={primeiroNome ? `Olá, ${primeiroNome}` : "Início"}
        descricao={usuario?.isAdmin ? "Visão geral das tarefas de todos os departamentos" : "Visão geral das tarefas do seu departamento"}
        acoes={
          <Link
            to="/tarefas/nova"
            className={botaoPrimarioCls}
          >
            <Plus size={16} /> Nova tarefa
          </Link>
        }
      />

      <Kpis>
        <Kpi rotulo="Tarefas ativas" icone={<ListChecks size={16} />} valor={ativas} apoio={`${total} no total`} carregando={loading} />
        <Kpi rotulo="Em andamento" icone={<Clock size={16} />} valor={emAndamento} apoio="Sendo executadas agora" carregando={loading} />
        <Kpi rotulo="Concluídas" icone={<CheckCircle2 size={16} />} valor={`${taxaConclusao}%`} apoio={`${concluidas} de ${total} tarefas`} carregando={loading} />
        <Kpi
          rotulo="Atrasadas"
          icone={<TriangleAlert size={16} />}
          valor={atrasadas}
          tom={atrasadas > 0 ? "neg" : undefined}
          apoio="Prazo vencido e não concluídas"
          carregando={loading}
        />
      </Kpis>

      <div className="grid gap-5 sm:gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_clamp(360px,26vw,440px)]">
        <Painel
          titulo="Tarefas em andamento"
          descricao="As mais recentes que estão sendo executadas"
          acoes={<Link to="/tarefas" className="text-brand text-[13px] font-semibold hover:underline">Ver todas</Link>}
        >
          {loading ? (
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[88px]" />)}
            </div>
          ) : recentTasks.length > 0 ? (
            <div className="flex flex-col gap-3">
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
            <EmptyState compact icon={<Clock size={20} />} title="Nenhuma tarefa em andamento" description="Quando uma tarefa começar, ela aparece aqui." />
          )}
        </Painel>

        <div className="flex flex-col gap-5 sm:gap-6 min-w-0">
          <Painel titulo="Distribuição por status" descricao={loading ? undefined : `${total} tarefas`}>
            {loading ? (
              <Skeleton className="h-32" />
            ) : (
              <>
                <div className="flex h-2 rounded-full overflow-hidden bg-rise-raised mb-5" aria-hidden>
                  {distribuicao.map((d) =>
                    d.count > 0 ? <span key={d.label} style={{ width: `${(d.count / Math.max(total, 1)) * 100}%`, backgroundColor: d.cor }} /> : null,
                  )}
                </div>
                <ul className="flex flex-col gap-3">
                  {distribuicao.map((d) => {
                    const pct = total > 0 ? Math.round((d.count / total) * 100) : 0;
                    return (
                      <li key={d.label} className="flex items-center gap-3 text-[13px]">
                        <span className="size-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.cor }} />
                        <span className="text-rise-fg-2 flex-1">{d.label}</span>
                        <span className="num text-rise-fg font-medium">{d.count}</span>
                        <span className="num text-rise-fg-3 w-10 text-right">{pct}%</span>
                      </li>
                    );
                  })}
                  <li className="flex items-center gap-3 text-[13px] pt-3 border-t border-rise-line">
                    <span className="size-2 rounded-full flex-shrink-0 bg-neg" />
                    <span className="text-rise-fg-2 flex-1">Atrasadas</span>
                    <span className={`num font-medium ${atrasadas > 0 ? "text-neg" : "text-rise-fg"}`}>{atrasadas}</span>
                    <span className="w-10" />
                  </li>
                </ul>
              </>
            )}
          </Painel>

          <Painel titulo="Acesso rápido">
            <div className="grid grid-cols-2 gap-2">
              {atalhos.map(({ label, desc, icon: Icon, to }) => (
                <Link
                  key={label}
                  to={to}
                  className="group rounded-[10px] border border-rise-line p-3 hover:bg-rise-hover hover:border-rise-line-3 transition-colors"
                >
                  <Icon size={18} className="text-rise-fg-3 group-hover:text-brand transition-colors mb-2" />
                  <p className="text-rise-fg text-[13px] font-semibold">{label}</p>
                  <p className="text-rise-fg-3 text-[12px] mt-0.5">{desc}</p>
                </Link>
              ))}
            </div>
            <a
              href="https://rise-finance-2.gitbook.io/rise-l-internal/93hIPck7wPVGbXmFrkis"
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-2 flex items-center gap-3 rounded-[10px] border border-rise-line p-3 hover:bg-rise-hover hover:border-rise-line-3 transition-colors"
            >
              <BookOpen size={18} className="text-rise-fg-3 group-hover:text-brand transition-colors" />
              <span className="flex-1 min-w-0">
                <span className="block text-rise-fg text-[13px] font-semibold">Governança</span>
                <span className="block text-rise-fg-3 text-[12px]">Documentação interna · GitBook</span>
              </span>
              <ArrowUpRight size={16} className="text-rise-fg-4" />
            </a>
          </Painel>
        </div>
      </div>
    </Pagina>
  );
}
