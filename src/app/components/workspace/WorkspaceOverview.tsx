import { tint } from "../../../lib/cor";
import { useState, useEffect } from "react";
import { Users, CheckSquare, FileText, TrendingUp, Target, Zap } from "lucide-react";
import { getTarefas, type TarefaDB } from "../../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../../lib/services/okrs";

interface WorkspaceOverviewProps {
  departamento: {
    id: string;
    nome: string;
    cor: string;
    membros: number;
    tarefasAbertas: number;
    documentos: number;
  };
  temPermissao: boolean;
}

export function WorkspaceOverview({ departamento, temPermissao }: WorkspaceOverviewProps) {
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);

  useEffect(() => {
    getTarefas({ departamento_id: departamento.id }).then(setTarefas).catch(console.error);
    getOkrs(departamento.id).then(setOkrs).catch(console.error);
  }, [departamento.id]);

  const tarefasEmAndamento = tarefas.filter((t) => t.status === "em-andamento").length;
  const tarefasConcluidas = tarefas.filter((t) => t.status === "concluido").length;
  const progressoMedioOKRs =
    okrs.length > 0
      ? okrs.reduce((acc, okr) => acc + okr.progresso, 0) / okrs.length
      : 0;

  const stats = [
    {
      label: "Membros do Time",
      valor: departamento.membros,
      icon: Users,
      cor: "var(--rise-brand)",
      descricao: "colaboradores ativos",
    },
    {
      label: "Tarefas em Andamento",
      valor: tarefasEmAndamento,
      icon: CheckSquare,
      cor: "var(--rise-pos)",
      descricao: "tarefas ativas",
    },
    {
      label: "Tarefas Concluídas",
      valor: tarefasConcluidas,
      icon: TrendingUp,
      cor: "var(--rise-info)",
      descricao: "tarefas finalizadas",
    },
    {
      label: "Documentos",
      valor: departamento.documentos,
      icon: FileText,
      cor: "var(--rise-s4)",
      descricao: "documentos disponíveis",
    },
    {
      label: "OKRs Ativos",
      valor: okrs.length,
      icon: Target,
      cor: "var(--rise-warn)",
      descricao: `${progressoMedioOKRs.toFixed(0)}% de progresso médio`,
    },
    {
      label: "Automações",
      valor: 0,
      icon: Zap,
      cor: "var(--rise-neg)",
      descricao: "automações configuradas",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="bg-gradient-to-br from-brand/10 to-transparent border border-brand/20 rounded-lg p-6">
        <h2 className="font-semibold text-rise-fg text-[24px] mb-2">
          Bem-vindo ao Workspace {departamento.nome}!
        </h2>
        <p className="font-normal text-rise-fg-2 text-[15px] leading-relaxed">
          {temPermissao
            ? "Você tem permissão total para criar e gerenciar formulários, documentos, automações e objetivos deste departamento."
            : "Você pode visualizar todas as informações, mas apenas executivos do departamento podem editar e criar novos itens."}
        </p>
      </div>

      {/* Stats Grid */}
      <div>
        <h3 className="font-semibold text-rise-fg text-[20px] mb-4">
          Estatísticas do Workspace
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 hover:border-rise-line-3 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${tint(stat.cor, 0x20)}` }}
                  >
                    <Icon size={24} style={{ color: stat.cor }} />
                  </div>
                </div>
                <p className="font-medium text-rise-fg-2 text-[14px] mb-2">
                  {stat.label}
                </p>
                <p className="font-semibold text-rise-fg text-[32px] mb-1">
                  {stat.valor}
                </p>
                <p className="font-normal text-rise-fg-3 text-[13px]">
                  {stat.descricao}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Funcionalidades Disponíveis */}
      <div>
        <h3 className="font-semibold text-rise-fg text-[20px] mb-4">
          Funcionalidades do Workspace
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <FileText size={24} className="text-brand" />
              <h4 className="font-semibold text-rise-fg text-[16px]">
                Formulários Personalizados
              </h4>
            </div>
            <p className="font-normal text-rise-fg-2 text-[14px] leading-relaxed">
              Crie formulários customizados para coleta de dados, pesquisas internas e processos do
              departamento.
            </p>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <FileText size={24} className="text-pos" />
              <h4 className="font-semibold text-rise-fg text-[16px]">
                Gestão de Documentos
              </h4>
            </div>
            <p className="font-normal text-rise-fg-2 text-[14px] leading-relaxed">
              Importe, exporte e edite documentos. Organize arquivos por categorias e mantenha tudo
              centralizado.
            </p>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <Zap size={24} className="text-warn" />
              <h4 className="font-semibold text-rise-fg text-[16px]">
                Automações Inteligentes
              </h4>
            </div>
            <p className="font-normal text-rise-fg-2 text-[14px] leading-relaxed">
              Configure triggers e ações automáticas baseadas em eventos. Economize tempo em tarefas
              repetitivas.
            </p>
          </div>

          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
            <div className="flex items-center gap-3 mb-3">
              <Target size={24} className="text-info" />
              <h4 className="font-semibold text-rise-fg text-[16px]">
                Objetivos e Metas
              </h4>
            </div>
            <p className="font-normal text-rise-fg-2 text-[14px] leading-relaxed">
              Defina objetivos semanais, mensais e anuais. Acompanhe o progresso e mantenha o time
              alinhado.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      {temPermissao && (
        <div className="bg-rise-surface border border-brand/40 rounded-lg p-6">
          <h3 className="font-semibold text-rise-fg text-[18px] mb-4">
            Ações Rápidas
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <button className="bg-inverse text-on-inverse px-4 py-3 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors">
              Criar Formulário
            </button>
            <button className="bg-pos text-on-inverse px-4 py-3 rounded-lg font-semibold text-[14px] hover:opacity-90 transition-colors">
              Upload Documento
            </button>
            <button className="bg-warn text-on-inverse px-4 py-3 rounded-lg font-semibold text-[14px] hover:bg-warn transition-colors">
              Nova Automação
            </button>
            <button className="bg-info text-on-inverse px-4 py-3 rounded-lg font-semibold text-[14px] hover:opacity-90 transition-colors">
              Novo Objetivo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
