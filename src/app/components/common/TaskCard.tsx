import { tint } from "../../../lib/cor";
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
  "planejamento": "var(--rise-info)",
  "em-andamento": "var(--rise-pos)",
  "concluido": "var(--rise-fg-3)",
  "pausado": "var(--rise-neg)",
};

const prioridadeColors = {
  "alta": "var(--rise-neg)",
  "media": "var(--rise-warn)",
  "baixa": "var(--rise-info)",
};

const statusLabels = {
  "planejamento": "Planejamento",
  "em-andamento": "Em Andamento",
  "concluido": "Concluído",
  "pausado": "Pausado",
};

export function TaskCard({ id, titulo, departamento, status, prioridade, responsavel, prazo, descricao, recorrente, etapa }: TaskCardProps) {
  const statusColor = statusColors[status as keyof typeof statusColors] || "var(--rise-info)";
  const prioridadeColor = prioridadeColors[prioridade as keyof typeof prioridadeColors] || "var(--rise-info)";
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
      <div className="bg-rise-surface border border-rise-line rounded-lg p-4 hover:border-brand transition-all cursor-pointer">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h4 className="font-semibold text-rise-fg text-[16px] mb-2 flex items-center gap-2">
              <span>{titulo}</span>
              {recorrente && <Repeat size={14} className="text-brand shrink-0" />}
            </h4>
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-1 rounded text-[12px] font-medium"
                style={{ backgroundColor: `${tint(statusColor, 0x20)}`, color: statusColor }}
              >
                {statusLabel}
              </span>
              {etapa && (
                <span
                  className="px-2 py-1 rounded text-[12px] font-medium"
                  style={{ backgroundColor: `${tint(etapa.cor, 0x20)}`, color: etapa.cor }}
                  title="Etapa do departamento"
                >
                  {etapa.label}
                </span>
              )}
              <span className="px-2 py-1 rounded bg-rise-raised text-rise-fg-2 text-[12px] font-normal">
                {departamentoLabel}
              </span>
            </div>
          </div>
          {prioridade === "alta" && (
            <AlertCircle size={20} style={{ color: prioridadeColor }} />
          )}
        </div>

        {descricao && (
          <p className="font-normal text-rise-fg-2 text-[14px] mb-3 line-clamp-2">
            {descricao}
          </p>
        )}

        <div className="flex items-center justify-between text-rise-fg-2 text-[13px]">
          <div className="flex items-center gap-2">
            <User size={14} />
            {semResponsavel ? (
              <span className="text-warn">Sem responsável</span>
            ) : (
              <span className="font-normal">{responsavel}</span>
            )}
          </div>
          <div
            className={`flex items-center gap-2 ${atraso > 0 ? "text-neg" : ""}`}
            title={atraso > 0 ? `Atrasada há ${atraso} ${atraso === 1 ? "dia" : "dias"}` : undefined}
          >
            <Calendar size={14} />
            <span className="font-normal">
              {formatDate(prazo)}
              {atraso > 0 && ` · ${atraso}d atraso`}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}