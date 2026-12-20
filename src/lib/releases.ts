// Regras puras das releases do departamento (migration 025).
// Datas sempre como "AAAA-MM-DD" (sem fuso).

export type StatusRelease = "planejada" | "em_desenvolvimento" | "entregue" | "adiada" | "cancelada";
export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";

export const STATUS_RELEASE: Record<StatusRelease, { rotulo: string; tom: Tom; cor: string }> = {
  planejada: { rotulo: "Planejada", tom: "default", cor: "var(--rise-fg-3)" },
  em_desenvolvimento: { rotulo: "Em desenvolvimento", tom: "info", cor: "var(--rise-info)" },
  entregue: { rotulo: "Entregue", tom: "success", cor: "var(--rise-pos)" },
  adiada: { rotulo: "Adiada", tom: "warning", cor: "var(--rise-warn)" },
  cancelada: { rotulo: "Cancelada", tom: "default", cor: "var(--rise-fg-4)" },
};

/** Canceladas ficam fora do calendário e dos números. */
export const ativa = (r: { status: StatusRelease }) => r.status !== "cancelada";

export interface ReleaseBase {
  nome: string;
  inicio: string | null;
  entrega_prevista: string;
  entrega_real: string | null;
  status: StatusRelease;
}

const DIA = 86_400_000;
const utc = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
};
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const diasEntre = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / DIA);
export const somarDias = (data: string, dias: number) => iso(utc(data) + dias * DIA);
export const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Dia em que a release aparece no calendário: entrega real, senão a prevista. */
export const dataNoCalendario = (r: ReleaseBase) => r.entrega_real ?? r.entrega_prevista;

/** Passou da data prevista e ainda não foi entregue (adiada não conta como atraso). */
export const estaAtrasada = (r: ReleaseBase, hoje: string) =>
  (r.status === "planejada" || r.status === "em_desenvolvimento") && r.entrega_prevista < hoje;

/** Segunda-feira da semana de `data`. */
export function inicioDaSemana(data: string): string {
  const dow = new Date(utc(data)).getUTCDay(); // 0 = domingo
  return somarDias(data, -((dow + 6) % 7));
}

export const diasDaSemana = (data: string) => {
  const seg = inicioDaSemana(data);
  return Array.from({ length: 7 }, (_, i) => somarDias(seg, i));
};

/** Semanas (seg→dom) que cobrem o mês. `mes` de 1 a 12. */
export function gradeDoMes(ano: number, mes: number): string[][] {
  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const ultimo = iso(Date.UTC(ano, mes, 0));
  const semanas: string[][] = [];
  for (let seg = inicioDaSemana(primeiro); seg <= ultimo; seg = somarDias(seg, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(seg, i)));
  }
  return semanas;
}

export function porDia<T extends ReleaseBase>(releases: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of releases) {
    const d = dataNoCalendario(r);
    m.set(d, [...(m.get(d) ?? []), r]);
  }
  return m;
}

export function indicadoresReleases(todas: ReleaseBase[], hoje: string) {
  const releases = todas.filter(ativa);
  const entregues = releases.filter((r) => r.status === "entregue" && r.entrega_real);
  const comCiclo = entregues.filter((r) => r.inicio);
  const ciclos = comCiclo.map((r) => diasEntre(r.inicio!, r.entrega_real!));
  const velocidadeMediaDias = ciclos.length ? Math.round(ciclos.reduce((a, b) => a + b, 0) / ciclos.length) : null;
  const noPrazo = entregues.filter((r) => r.entrega_real! <= r.entrega_prevista).length;
  const ano = hoje.slice(0, 4);
  const proxima = releases
    .filter((r) => r.status !== "entregue" && r.status !== "adiada" && r.entrega_prevista >= hoje)
    .sort((a, b) => a.entrega_prevista.localeCompare(b.entrega_prevista))[0] ?? null;
  return {
    total: releases.length,
    canceladas: todas.length - releases.length,
    entregues: entregues.length,
    entreguesNoAno: entregues.filter((r) => r.entrega_real!.startsWith(ano)).length,
    emDesenvolvimento: releases.filter((r) => r.status === "em_desenvolvimento").length,
    atrasadas: releases.filter((r) => estaAtrasada(r, hoje)).length,
    velocidadeMediaDias,
    pontualidade: entregues.length ? Math.round((noPrazo / entregues.length) * 100) : null,
    proxima,
  };
}

/** "14 dias (2 semanas)" */
export function textoDuracao(dias: number): string {
  const semanas = Math.round((dias / 7) * 10) / 10;
  const s = Number.isInteger(semanas) ? String(semanas) : semanas.toLocaleString("pt-BR");
  return `${dias} dia${dias === 1 ? "" : "s"} (${s} semana${semanas === 1 ? "" : "s"})`;
}

/** "Apex 1.5" — projeto + versão (ou só o projeto). */
export const rotuloRelease = (projeto: string | null | undefined, versao: string | null | undefined) =>
  [projeto, versao].filter(Boolean).join(" ");

/** Indicadores de cada projeto, na ordem dada; projetos sem release ficam de fora. */
export function indicadoresPorProjeto<P extends { id: string }>(
  releases: (ReleaseBase & { projeto_id: string })[],
  projetos: P[],
  hoje: string,
) {
  return projetos
    .map((p) => ({ projeto: p, ...indicadoresReleases(releases.filter((r) => r.projeto_id === p.id), hoje) }))
    .filter((x) => x.total + x.canceladas > 0);
}
