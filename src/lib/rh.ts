// Regras puras do RH (migration 029). Datas "AAAA-MM-DD".

import { diasEntre, somarDias } from "./releases";

export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";
export type Regime = "clt" | "pj" | "estagio" | "socio" | "outro";
export type Situacao = "ativo" | "afastado" | "desligado";
export type TipoAusencia = "ferias" | "atestado" | "folga" | "licenca" | "outro";
export type StatusAusencia = "pendente" | "aprovada" | "recusada" | "cancelada";
export type TipoRegistro = "ocorrencia" | "feedback" | "reconhecimento";
export type Gravidade = "leve" | "moderada" | "grave";

export const REGIMES: Record<Regime, string> = { clt: "CLT", pj: "PJ", estagio: "Estágio", socio: "Sócio", outro: "Outro" };
export const SITUACOES: Record<Situacao, { rotulo: string; tom: Tom }> = {
  ativo: { rotulo: "Ativo", tom: "success" },
  afastado: { rotulo: "Afastado", tom: "warning" },
  desligado: { rotulo: "Desligado", tom: "default" },
};
export const TIPOS_AUSENCIA: Record<TipoAusencia, { rotulo: string; cor: string }> = {
  ferias: { rotulo: "Férias", cor: "var(--rise-info)" },
  atestado: { rotulo: "Atestado", cor: "var(--rise-neg)" },
  folga: { rotulo: "Folga", cor: "var(--rise-brand)" },
  licenca: { rotulo: "Licença", cor: "var(--rise-s4)" },
  outro: { rotulo: "Outro", cor: "var(--rise-fg-3)" },
};
export const STATUS_AUSENCIA: Record<StatusAusencia, { rotulo: string; tom: Tom }> = {
  pendente: { rotulo: "Pendente", tom: "warning" },
  aprovada: { rotulo: "Aprovada", tom: "success" },
  recusada: { rotulo: "Recusada", tom: "error" },
  cancelada: { rotulo: "Cancelada", tom: "default" },
};
export const TIPOS_REGISTRO: Record<TipoRegistro, { rotulo: string; tom: Tom }> = {
  ocorrencia: { rotulo: "Ocorrência", tom: "error" },
  feedback: { rotulo: "Feedback", tom: "info" },
  reconhecimento: { rotulo: "Reconhecimento", tom: "success" },
};
export const GRAVIDADES: Record<Gravidade, { rotulo: string; tom: Tom }> = {
  leve: { rotulo: "Leve", tom: "info" },
  moderada: { rotulo: "Moderada", tom: "warning" },
  grave: { rotulo: "Grave", tom: "error" },
};
export const CATEGORIAS: Record<TipoRegistro, string[]> = {
  ocorrencia: ["Má conduta", "Erro de processo", "Falta no trabalho", "Comportamento inadequado", "Violação de políticas", "Conflito com equipe", "Outro"],
  feedback: ["Desempenho", "Comportamento", "Entregas", "Colaboração", "Desenvolvimento", "Outro"],
  reconhecimento: ["Entrega", "Iniciativa", "Colaboração", "Cliente", "Outro"],
};

/** Dias corridos da ausência, contando início e fim. */
export const diasAusencia = (inicio: string, fim: string) => diasEntre(inicio, fim) + 1;

export interface AusenciaBase { inicio: string; fim: string; status: StatusAusencia }

export const ausenteEm = (a: AusenciaBase, dia: string) => a.status === "aprovada" && a.inicio <= dia && dia <= a.fim;

/** "2 anos e 3 meses", "5 meses", "menos de 1 mês". */
export function tempoDeCasa(admissao: string | null, ate: string): string | null {
  if (!admissao || admissao > ate) return null;
  const [a1, m1, d1] = admissao.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  let meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (meses < 1) return "menos de 1 mês";
  const anos = Math.floor(meses / 12);
  meses %= 12;
  const pa = anos ? `${anos} ano${anos === 1 ? "" : "s"}` : "";
  const pm = meses ? `${meses} ${meses === 1 ? "mês" : "meses"}` : "";
  return [pa, pm].filter(Boolean).join(" e ");
}

export interface ColabBase { situacao: Situacao; regime: Regime; departamento_id: string | null; admissao: string | null; desligamento: string | null }

export function indicadoresRH(colabs: ColabBase[], ausencias: AusenciaBase[], hoje: string) {
  const ativos = colabs.filter((c) => c.situacao !== "desligado");
  const ha90 = somarDias(hoje, -90);
  const ha365 = somarDias(hoje, -365);
  const em30 = somarDias(hoje, 30);
  const porRegime = new Map<Regime, number>();
  const porArea = new Map<string, number>();
  for (const c of ativos) {
    porRegime.set(c.regime, (porRegime.get(c.regime) ?? 0) + 1);
    const k = c.departamento_id ?? "";
    porArea.set(k, (porArea.get(k) ?? 0) + 1);
  }
  return {
    ativos: ativos.length,
    afastados: colabs.filter((c) => c.situacao === "afastado").length,
    admissoes90: colabs.filter((c) => c.admissao && c.admissao >= ha90 && c.admissao <= hoje).length,
    desligamentos12m: colabs.filter((c) => c.desligamento && c.desligamento >= ha365 && c.desligamento <= hoje).length,
    ausentesHoje: ausencias.filter((a) => ausenteEm(a, hoje)).length,
    pendentes: ausencias.filter((a) => a.status === "pendente").length,
    proximas30: ausencias.filter((a) => a.status === "aprovada" && a.inicio > hoje && a.inicio <= em30).length,
    porRegime,
    porArea,
  };
}
