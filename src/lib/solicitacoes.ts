// Regras puras do módulo de Solicitações (espelham a migration 019).

export type StatusSolicitacao = "aberta" | "em_andamento" | "aguardando" | "concluida" | "recusada" | "cancelada";
export type PrioridadeSolicitacao = "baixa" | "media" | "alta" | "urgente";
export type CategoriaSolicitacao = "acesso" | "compra" | "documento" | "informacao" | "suporte" | "outro";
export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";

export const STATUS_SOLICITACAO: Record<StatusSolicitacao, { rotulo: string; tom: Tom }> = {
  aberta: { rotulo: "Aberta", tom: "info" },
  em_andamento: { rotulo: "Em andamento", tom: "brand" },
  aguardando: { rotulo: "Aguardando quem pediu", tom: "warning" },
  concluida: { rotulo: "Concluída", tom: "success" },
  recusada: { rotulo: "Recusada", tom: "error" },
  cancelada: { rotulo: "Cancelada", tom: "default" },
};

export const PRIORIDADE_SOLICITACAO: Record<PrioridadeSolicitacao, { rotulo: string; tom: Tom }> = {
  baixa: { rotulo: "Baixa", tom: "default" },
  media: { rotulo: "Média", tom: "info" },
  alta: { rotulo: "Alta", tom: "warning" },
  urgente: { rotulo: "Urgente", tom: "error" },
};

export const CATEGORIA_SOLICITACAO: Record<CategoriaSolicitacao, string> = {
  acesso: "Acesso / permissão",
  compra: "Compra / pagamento",
  documento: "Documento",
  informacao: "Informação",
  suporte: "Suporte",
  outro: "Outro",
};

export const STATUS_FINAIS: StatusSolicitacao[] = ["concluida", "recusada", "cancelada"];
export const STATUS_EM_ABERTO: StatusSolicitacao[] = ["aberta", "em_andamento", "aguardando"];

export const estaFinalizada = (s: StatusSolicitacao) => STATUS_FINAIS.includes(s);

/** Situações para as quais a pessoa pode mudar a solicitação agora. */
export function proximasSituacoes(atual: StatusSolicitacao, papel: { atende: boolean; solicitante: boolean }): StatusSolicitacao[] {
  if (papel.atende) {
    if (estaFinalizada(atual)) return atual === "cancelada" ? [] : ["em_andamento"]; // reabrir
    return (["aberta", "em_andamento", "aguardando", "concluida", "recusada", "cancelada"] as StatusSolicitacao[]).filter(
      (s) => s !== atual,
    );
  }
  if (papel.solicitante && !estaFinalizada(atual)) return ["cancelada"];
  return [];
}

/** Quem pediu só edita o texto enquanto ninguém começou a atender. */
export function podeEditarTexto(atual: StatusSolicitacao, papel: { atende: boolean; solicitante: boolean }): boolean {
  if (papel.atende) return !estaFinalizada(atual);
  return papel.solicitante && (atual === "aberta" || atual === "aguardando");
}

export const precisaResolucao = (s: StatusSolicitacao) => s === "concluida" || s === "recusada";

export interface NovaSolicitacao {
  titulo: string;
  descricao: string;
  departamento_destino: string;
  categoria: CategoriaSolicitacao;
  prioridade: PrioridadeSolicitacao;
  prazo: string | null;
}

export function validarSolicitacao(s: NovaSolicitacao, hoje: string): Record<string, string> {
  const e: Record<string, string> = {};
  const t = s.titulo.trim();
  if (t.length < 3) e.titulo = "Escreva um título com pelo menos 3 caracteres";
  else if (t.length > 160) e.titulo = "Use no máximo 160 caracteres";
  if (s.descricao.length > 5000) e.descricao = "Use no máximo 5.000 caracteres";
  if (!s.departamento_destino) e.departamento_destino = "Escolha a área que vai atender";
  if (s.prazo && s.prazo < hoje) e.prazo = "O prazo não pode estar no passado";
  return e;
}

/** Em aberto e com prazo vencido. `hoje` no formato AAAA-MM-DD. */
export function solicitacaoAtrasada(s: { status: StatusSolicitacao; prazo: string | null }, hoje: string): boolean {
  return !!s.prazo && !estaFinalizada(s.status) && s.prazo < hoje;
}

export type AbaSolicitacoes = "recebidas" | "enviadas" | "todas";

/** Filtra pela aba: recebidas = áreas que eu atendo; enviadas = que eu pedi. */
export function filtrarPorAba<T extends { solicitante_id: string; departamento_destino: string; responsavel_id: string | null }>(
  lista: T[],
  aba: AbaSolicitacoes,
  eu: string,
  atendo: (dept: string) => boolean,
): T[] {
  if (aba === "enviadas") return lista.filter((s) => s.solicitante_id === eu);
  if (aba === "recebidas") return lista.filter((s) => atendo(s.departamento_destino) || s.responsavel_id === eu);
  return lista;
}

/** Texto de um evento do histórico. */
export function descreverEvento(
  ev: { tipo: string; de: string | null; para: string | null },
  nomes: { pessoa: (id: string | null) => string; area: (id: string | null) => string },
): string {
  switch (ev.tipo) {
    case "criada":
      return `abriu a solicitação para ${nomes.area(ev.para)}`;
    case "status": {
      const para = STATUS_SOLICITACAO[ev.para as StatusSolicitacao]?.rotulo ?? ev.para;
      return `mudou a situação para ${para}`;
    }
    case "responsavel":
      return ev.para ? `atribuiu a ${nomes.pessoa(ev.para)}` : "removeu o responsável";
    case "transferida":
      return `transferiu de ${nomes.area(ev.de)} para ${nomes.area(ev.para)}`;
    case "prazo":
      return ev.para ? `definiu o prazo para ${formatarDataCurta(ev.para)}` : "removeu o prazo";
    case "prioridade": {
      const p = PRIORIDADE_SOLICITACAO[ev.para as PrioridadeSolicitacao]?.rotulo ?? ev.para;
      return `mudou a prioridade para ${p}`;
    }
    default:
      return "alterou a solicitação";
  }
}

export function formatarDataCurta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}
