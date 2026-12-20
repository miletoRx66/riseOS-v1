import { tint } from "../../../lib/cor";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TarefaDB } from "../../../lib/services/tarefas";
import { gradeDoMes, isoLocal } from "../../../lib/calendario";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const COR_STATUS: Record<string, string> = {
  planejamento: "var(--rise-info)",
  "em-andamento": "var(--rise-pos)",
  pausado: "var(--rise-warn)",
  concluido: "var(--rise-fg-3)",
};
const MAX_POR_DIA = 3;

/** Tarefas distribuídas pelo prazo num calendário mensal. */
export function CalendarioTarefas({ tarefas }: { tarefas: TarefaDB[] }) {
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth());
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const hojeIso = isoLocal(hoje);

  const grade = useMemo(() => gradeDoMes(ano, mes), [ano, mes]);
  const porDia = useMemo(() => {
    const m = new Map<string, TarefaDB[]>();
    for (const t of tarefas) {
      if (!t.prazo) continue;
      const d = t.prazo.slice(0, 10);
      m.set(d, [...(m.get(d) ?? []), t]);
    }
    return m;
  }, [tarefas]);
  const semPrazo = tarefas.filter((t) => !t.prazo && t.status !== "concluido").length;

  const mudarMes = (delta: number) => {
    const d = new Date(ano, mes + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth());
    setDiaAberto(null);
  };

  return (
    <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 mb-8">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button onClick={() => mudarMes(-1)} className="w-8 h-8 rounded-lg border border-rise-line flex items-center justify-center text-rise-fg-2 hover:text-brand" aria-label="Mês anterior">
            <ChevronLeft size={16} />
          </button>
          <h3 className="text-rise-fg font-semibold text-[16px] min-w-[160px] text-center">{MESES[mes]} {ano}</h3>
          <button onClick={() => mudarMes(1)} className="w-8 h-8 rounded-lg border border-rise-line flex items-center justify-center text-rise-fg-2 hover:text-brand" aria-label="Próximo mês">
            <ChevronRight size={16} />
          </button>
          <button onClick={() => { setAno(hoje.getFullYear()); setMes(hoje.getMonth()); }} className="ml-2 text-[12px] text-brand hover:underline">
            Hoje
          </button>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-rise-fg-3 flex-wrap">
          {Object.entries({ Planejamento: COR_STATUS.planejamento, "Em andamento": COR_STATUS["em-andamento"], Pausado: COR_STATUS.pausado, Concluído: COR_STATUS.concluido }).map(([l, c]) => (
            <span key={l} className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: c }} />{l}</span>
          ))}
          {semPrazo > 0 && <span className="text-rise-fg-4">· {semPrazo} sem prazo não aparecem aqui</span>}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {SEMANA.map((d) => (
          <div key={d} className="text-center text-[11px] font-semibold text-rise-fg-3 py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grade.map((d) => {
          const lista = porDia.get(d.iso) ?? [];
          const aberto = diaAberto === d.iso;
          const visiveis = aberto ? lista : lista.slice(0, MAX_POR_DIA);
          const atrasadoNoDia = d.iso < hojeIso && lista.some((t) => t.status !== "concluido");
          return (
            <div
              key={d.iso}
              className={`min-h-[96px] rounded-md p-1.5 border ${
                d.iso === hojeIso ? "border-brand" : atrasadoNoDia ? "border-neg/40" : "border-rise-line"
              } ${d.doMes ? "bg-rise-raised" : "bg-rise-bg opacity-50"}`}
            >
              <div className={`text-right text-[11px] mb-1 ${d.iso === hojeIso ? "text-brand font-semibold" : "text-rise-fg-3"}`}>{d.dia}</div>
              <div className="space-y-0.5">
                {visiveis.map((t) => {
                  const cor = COR_STATUS[t.status] ?? "var(--rise-info)";
                  return (
                    <Link
                      key={t.id}
                      to={`/tarefas/${t.id}`}
                      title={`${t.titulo}${t.responsavel ? ` · ${t.responsavel.nome}` : ""}`}
                      className={`block truncate text-[10px] leading-tight px-1.5 py-0.5 rounded border ${t.status === "concluido" ? "line-through" : ""}`}
                      style={{ background: `${tint(cor, 0x22)}`, color: cor, borderColor: `${tint(cor, 0x44)}` }}
                    >
                      {t.titulo}
                    </Link>
                  );
                })}
                {lista.length > MAX_POR_DIA && (
                  <button onClick={() => setDiaAberto(aberto ? null : d.iso)} className="text-[10px] text-rise-fg-3 hover:text-brand px-1">
                    {aberto ? "menos" : `+${lista.length - MAX_POR_DIA} mais`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
