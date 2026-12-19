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
  "pausado": "var(--rise-warn)",
};

const statusLabels = {
  "planejamento": "Planejamento",
  "em-andamento": "Em andamento",
  "concluido": "Concluído",
  "pausado": "Pausado",
};

export function TaskCard({ id, titulo, departamento, status, prioridade, responsavel, prazo, descricao, recorrente, etapa }: TaskCardProps) {
  const statusColor = statusColors[status as keyof typeof statusColors] || "var(--rise-info)";
  const statusLabel = statusLabels[status as keyof typeof statusLabels] || status;
  const departamentoLabel = departamento;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "Sem prazo";
    return paraData(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  };
  const atraso = diasDeAtraso({ status, prazo: prazo || null });
  const semResponsavel = (!responsavel || responsavel === "—") && status !== "concluido";

  const chip = "inline-flex items-center h-[22px] px-2 rounded-[6px] border text-[11px] font-semibold whitespace-nowrap";

  return (
    <Link
      to={`/tarefas/${id}`}
      className="block bg-rise-surface border border-rise-line rounded-[12px] p-4 hover:border-rise-line-3 hover:bg-rise-hover transition-colors"
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <h4 className="font-semibold text-rise-fg text-[14px] leading-5 flex items-center gap-2 min-w-0">
          <span className="line-clamp-2">{titulo}</span>
          {recorrente && <Repeat size={13} className="text-brand shrink-0" aria-label="Recorrente" />}
        </h4>
        {prioridade === "alta" && (
          <span className={`${chip} bg-err-bg border-err-bd text-err-tx gap-1 flex-shrink-0`}>
            <AlertCircle size={12} /> Alta
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        <span
          className={chip}
          style={{ backgroundColor: tint(statusColor, 0.14), borderColor: tint(statusColor, 0.35), color: statusColor }}
        >
          {statusLabel}
        </span>
        {etapa && (
          <span
            className={chip}
            style={{ backgroundColor: tint(etapa.cor, 0.14), borderColor: tint(etapa.cor, 0.35), color: etapa.cor }}
            title="Etapa do departamento"
          >
            {etapa.label}
          </span>
        )}
        <span className={`${chip} bg-neu-bg border-neu-bd text-neu-tx font-medium`}>{departamentoLabel}</span>
      </div>

      {descricao && (
        <p className="text-rise-fg-3 text-[13px] leading-[18px] mb-3 line-clamp-2">{descricao}</p>
      )}

      <div className="flex items-center justify-between gap-3 text-rise-fg-3 text-[12px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <User size={13} className="flex-shrink-0" />
          {semResponsavel ? (
            <span className="text-warn">Sem responsável</span>
          ) : (
            <span className="truncate">{responsavel}</span>
          )}
        </div>
        <div
          className={`flex items-center gap-1.5 flex-shrink-0 num ${atraso > 0 ? "text-neg" : ""}`}
          title={atraso > 0 ? `Atrasada há ${atraso} ${atraso === 1 ? "dia" : "dias"}` : undefined}
        >
          <Calendar size={13} />
          <span>
            {formatDate(prazo)}
            {atraso > 0 && ` · ${atraso}d atraso`}
          </span>
        </div>
      </div>
    </Link>
  );
}
