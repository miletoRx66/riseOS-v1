/**
 * Indicadores de tarefas calculados a partir dos dados reais.
 * Fonte única para relatórios, PDFs e alertas — nenhum valor fixo.
 */

export interface TarefaParaIndicador {
  status: string;
  prazo: string | null;
  responsavel_id: string | null;
  concluido_em?: string | null;
  atualizado_em?: string;
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export const STATUS_CONCLUIDO = "concluido";

/** Data local no formato YYYY-MM-DD (o prazo é uma coluna date, sem fuso). */
export function hojeISO(agora: Date = new Date()): string {
  const y = agora.getFullYear();
  const m = String(agora.getMonth() + 1).padStart(2, "0");
  const d = String(agora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function estaConcluida(t: Pick<TarefaParaIndicador, "status">): boolean {
  return t.status === STATUS_CONCLUIDO;
}

/** Aberta e com prazo anterior a hoje. Tarefa que vence hoje ainda não está atrasada. */
export function estaAtrasada(t: Pick<TarefaParaIndicador, "status" | "prazo">, hoje: string = hojeISO()): boolean {
  return !estaConcluida(t) && !!t.prazo && t.prazo.slice(0, 10) < hoje;
}

/** Dias de atraso (0 se não estiver atrasada). */
export function diasDeAtraso(t: Pick<TarefaParaIndicador, "status" | "prazo">, hoje: string = hojeISO()): number {
  if (!estaAtrasada(t, hoje)) return 0;
  const ms = Date.parse(`${hoje}T00:00:00Z`) - Date.parse(`${t.prazo!.slice(0, 10)}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export interface IndicadoresTarefas {
  total: number;
  concluidas: number;
  abertas: number;
  emAndamento: number;
  planejamento: number;
  atrasadas: number;
  semResponsavel: number;
  /** % de tarefas concluídas sobre o total (0–100, uma casa decimal). */
  taxaConclusao: number;
  /** % das tarefas abertas que estão em dia (0–100). 100 quando não há abertas. */
  emDia: number;
}

export function calcularIndicadores(tarefas: TarefaParaIndicador[], hoje: string = hojeISO()): IndicadoresTarefas {
  const total = tarefas.length;
  const concluidas = tarefas.filter(estaConcluida).length;
  const abertasLista = tarefas.filter((t) => !estaConcluida(t));
  const atrasadas = abertasLista.filter((t) => estaAtrasada(t, hoje)).length;
  const abertas = abertasLista.length;
  return {
    total,
    concluidas,
    abertas,
    emAndamento: tarefas.filter((t) => t.status === "em-andamento").length,
    planejamento: tarefas.filter((t) => t.status === "planejamento").length,
    atrasadas,
    semResponsavel: abertasLista.filter((t) => !t.responsavel_id).length,
    taxaConclusao: total ? Math.round((concluidas / total) * 1000) / 10 : 0,
    emDia: abertas ? Math.round(((abertas - atrasadas) / abertas) * 100) : 100,
  };
}

export interface PontoMensal {
  /** Chave YYYY-MM */
  chave: string;
  mes: string;
  valor: number;
  atual: boolean;
}

/**
 * Tarefas concluídas por mês nos últimos `meses` meses (inclui o mês atual).
 * Usa concluido_em; para registros antigos sem essa data, usa atualizado_em.
 */
export function concluidasPorMes(tarefas: TarefaParaIndicador[], meses = 6, agora: Date = new Date()): PontoMensal[] {
  const pontos: PontoMensal[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    pontos.push({
      chave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      mes: MESES[d.getMonth()],
      valor: 0,
      atual: i === 0,
    });
  }
  const porChave = new Map(pontos.map((p) => [p.chave, p]));
  for (const t of tarefas) {
    if (!estaConcluida(t)) continue;
    const data = t.concluido_em ?? t.atualizado_em;
    if (!data) continue;
    const ponto = porChave.get(data.slice(0, 7));
    if (ponto) ponto.valor += 1;
  }
  return pontos;
}
