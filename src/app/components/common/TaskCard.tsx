import { Calendar, User, AlertCircle, Repeat } from "lucide-react";
import { Link } from "react-router";
import { paraData } from "../../../lib/format";
import { diasDeAtraso } from "../../../lib/indicadoresTarefas";

interface TaskCardProps {
  id: string;
  titulo: string;
  departamento: string;
  status: string;
  prioridade: string;
  responsavel: string;
  prazo: string;
  descricao?: string;
  recorrente?: boolean;
  etapa?: { label: string; cor: string } | null;
}

const statusColors = {
  "planejamento": "#6B8AFF",
  "em-andamento": "#28d939",
  "concluido": "#bdbdbd",
  "pausado": "#ec5d5e",
};

const prioridadeColors = {
  "alta": "#ec5d5e",
  "media": "#f59e0b",
  "baixa": "#6B8AFF",
};

const statusLabels = {
  "planejamento": "Planejamento",
  "em-andamento": "Em Andamento",
  "concluido": "Concluído",
  "pausado": "Pausado",
};

export function TaskCard({ id, titulo, departamento, status, prioridade, responsavel, prazo, descricao, recorrente, etapa }: TaskCardProps) {
  const statusColor = statusColors[status as keyof typeof statusColors] || "#6B8AFF";
  const prioridadeColor = prioridadeColors[prioridade as keyof typeof prioridadeColors] || "#6B8AFF";
  const statusLabel = statusLabels[status as keyof typeof statusLabels] || status;
  const departamentoLabel = departamento;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "Sem prazo";
    return paraData(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  };
  const atraso = diasDeAtraso({ status, prazo: prazo || null });
  const semResponsavel = (!responsavel || responsavel === "—") && status !== "concluido";

  return (
    <Link to={`/tarefas/${id}`}>
      <div className="bg-rise-surface border border-rise-line rounded-lg p-4 hover:border-[#14E9BC] transition-all cursor-pointer">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h4 className="font-['Inter:Semi_Bold',sans-serif] font-semibold text-rise-fg text-[16px] mb-2 flex items-center gap-2">
              <span>{titulo}</span>
              {recorrente && <Repeat size={14} className="text-[#14E9BC] shrink-0" />}
            </h4>
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-1 rounded text-[12px] font-['Inter:Medium',sans-serif]"
                style={{ backgroundColor: `${statusColor}20`, color: statusColor }}
              >
                {statusLabel}
              </span>
              {etapa && (
                <span
                  className="px-2 py-1 rounded text-[12px] font-['Inter:Medium',sans-serif]"
                  style={{ backgroundColor: `${etapa.cor}20`, color: etapa.cor }}
                  title="Etapa do departamento"
                >
                  {etapa.label}
                </span>
              )}
              <span className="px-2 py-1 rounded bg-rise-raised text-rise-fg-2 text-[12px] font-['Inter:Regular',sans-serif]">
                {departamentoLabel}
              </span>
            </div>
          </div>
          {prioridade === "alta" && (
            <AlertCircle size={20} style={{ color: prioridadeColor }} />
          )}
        </div>

        {descricao && (
          <p className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[14px] mb-3 line-clamp-2">
            {descricao}
          </p>
        )}

        <div className="flex items-center justify-between text-rise-fg-2 text-[13px]">
          <div className="flex items-center gap-2">
            <User size={14} />
            {semResponsavel ? (
              <span className="text-[#f59e0b]">Sem responsável</span>
            ) : (
              <span className="font-['Inter:Regular',sans-serif]">{responsavel}</span>
            )}
          </div>
          <div
            className={`flex items-center gap-2 ${atraso > 0 ? "text-[#ec5d5e]" : ""}`}
            title={atraso > 0 ? `Atrasada há ${atraso} ${atraso === 1 ? "dia" : "dias"}` : undefined}
          >
            <Calendar size={14} />
            <span className="font-['Inter:Regular',sans-serif]">
              {formatDate(prazo)}
              {atraso > 0 && ` · ${atraso}d atraso`}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}