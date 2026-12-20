// Regras puras do Roadmap (migration 028). Datas "AAAA-MM-DD"; trimestre "AAAA-Qn".

import { dataNoCalendario, estaAtrasada, type ReleaseBase } from "./releases";

export type Compromisso = "comprometido" | "planejado" | "aposta";
export type Situacao = "aberto" | "concluido" | "descartado";

export const COMPROMISSOS: Record<Compromisso, { rotulo: string; cor: string; tracejado: boolean }> = {
  comprometido: { rotulo: "Comprometido / em curso", cor: "var(--rise-info)", tracejado: false },
  planejado: { rotulo: "Planejado", cor: "var(--rise-pos)", tracejado: false },
  aposta: { rotulo: "Aposta / a validar", cor: "var(--rise-s4)", tracejado: true },
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const trimestreDe = (iso: string) => `${iso.slice(0, 4)}-Q${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;

export function somarTrimestres(t: string, n: number): string {
  const idx = +t.slice(0, 4) * 4 + (+t.slice(6) - 1) + n;
  return `${Math.floor(idx / 4)}-Q${(idx % 4) + 1}`;
}

export interface Horizonte {
  /** "2027-Q1" ou "horizonte" */
  chave: string;
  rotulo: string;
  sub: string;
  agora: boolean;
}

/** Trimestre atual, os 2 seguintes e "Horizonte" (o que vier depois ou sem trimestre). */
export function horizontes(hoje: string): Horizonte[] {
  const atual = trimestreDe(hoje);
  const tri = (t: string, agora: boolean): Horizonte => {
    const q = +t.slice(6);
    return {
      chave: t,
      rotulo: agora ? "Agora" : `Q${q} ${t.slice(0, 4)}`,
      sub: `${agora ? `Q${q} · ` : ""}${MESES[(q - 1) * 3]} – ${MESES[(q - 1) * 3 + 2]} ${t.slice(0, 4)}`,
      agora,
    };
  };
  const depois = somarTrimestres(atual, 3);
  const semestre = +depois.slice(6) <= 2 ? `H1 ${depois.slice(0, 4)}` : `H2 ${depois.slice(0, 4)}`;
  return [
    tri(atual, true),
    tri(somarTrimestres(atual, 1), false),
    tri(somarTrimestres(atual, 2), false),
    { chave: "horizonte", rotulo: "Horizonte", sub: `${semestre}+`, agora: false },
  ];
}

/** Coluna de um trimestre: passado (não concluído) cai em "Agora"; além do 3º cai em Horizonte. */
export function colunaDoTrimestre(trimestre: string | null, hoje: string): string {
  if (!trimestre) return "horizonte";
  const [agora, , ultimo] = horizontes(hoje).map((h) => h.chave);
  if (trimestre < agora) return agora;
  if (trimestre > ultimo) return "horizonte";
  return trimestre;
}

/**
 * Coluna de uma release: pelo trimestre da entrega (real, se entregue).
 * Canceladas e entregues em trimestres passados ficam de fora (null);
 * atrasadas de trimestres passados aparecem em "Agora".
 */
export function colunaDaRelease(r: ReleaseBase, hoje: string): string | null {
  if (r.status === "cancelada") return null;
  const t = trimestreDe(dataNoCalendario(r));
  const agora = trimestreDe(hoje);
  if (t < agora) return r.status === "entregue" ? null : estaAtrasada(r, hoje) || r.status === "adiada" ? agora : null;
  return colunaDoTrimestre(t, hoje);
}

/** Item do roadmap: descartados somem; concluídos de trimestres passados também. */
export function colunaDoItem(i: { trimestre: string | null; situacao: Situacao }, hoje: string): string | null {
  if (i.situacao === "descartado") return null;
  if (i.situacao === "concluido" && i.trimestre && i.trimestre < trimestreDe(hoje)) return null;
  return colunaDoTrimestre(i.trimestre, hoje);
}

/** Compromisso de uma release, pelo andamento. */
export const compromissoDaRelease = (status: string): Compromisso =>
  status === "planejada" || status === "adiada" ? "planejado" : "comprometido";

/** Opções de trimestre para o cadastro: do atual até 8 trimestres à frente. */
export function opcoesTrimestre(hoje: string, atualDoItem?: string | null): { valor: string; rotulo: string }[] {
  const base = trimestreDe(hoje);
  const lista = Array.from({ length: 8 }, (_, i) => somarTrimestres(base, i));
  if (atualDoItem && !lista.includes(atualDoItem)) lista.unshift(atualDoItem);
  return [
    ...lista.map((t) => ({ valor: t, rotulo: `Q${t.slice(6)} ${t.slice(0, 4)}${t === base ? " (atual)" : ""}` })),
    { valor: "", rotulo: "Horizonte (sem trimestre)" },
  ];
}
