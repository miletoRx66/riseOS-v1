/** Texto legível de um registro de histórico de tarefa. */

const STATUS: Record<string, string> = {
  planejamento: "Planejamento",
  "em-andamento": "Em andamento",
  concluido: "Concluído",
  pausado: "Pausado",
};

const PRIORIDADE: Record<string, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  urgente: "Urgente",
};

function data(v: unknown): string {
  if (typeof v !== "string" || !v) return "sem prazo";
  const [y, m, d] = v.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function rotulo(mapa: Record<string, string>, v: unknown): string {
  return typeof v === "string" ? mapa[v] ?? v : "—";
}

export function descreverAtividade(a: { tipo: string; descricao: string; metadata: Record<string, unknown> | null }): string {
  const m = a.metadata ?? {};
  switch (a.tipo) {
    case "criacao":
      return "criou a tarefa";
    case "exclusao":
      return "mandou a tarefa para a lixeira";
    case "restauracao":
      return "restaurou a tarefa da lixeira";
    case "status":
      return `mudou o status de ${rotulo(STATUS, m.de)} para ${rotulo(STATUS, m.para)}`;
    case "responsavel":
      if (!m.para) return `removeu o responsável${m.de ? ` (${m.de})` : ""}`;
      return m.de ? `trocou o responsável de ${m.de} para ${m.para}` : `atribuiu a ${m.para}`;
    case "prazo":
      return `mudou o prazo de ${data(m.de)} para ${data(m.para)}`;
    case "prioridade":
      return `mudou a prioridade de ${rotulo(PRIORIDADE, m.de)} para ${rotulo(PRIORIDADE, m.para)}`;
    case "subtarefa":
      return typeof m.titulo === "string" ? `${a.descricao}: "${m.titulo}"` : a.descricao;
    default:
      return a.descricao;
  }
}
