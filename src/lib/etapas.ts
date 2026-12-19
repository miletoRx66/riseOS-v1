// Regras puras das etapas por departamento (sem React nem Supabase).

export type StatusBase = "planejamento" | "em-andamento" | "pausado" | "concluido";

export const STATUS_BASE: { valor: StatusBase; rotulo: string; cor: string }[] = [
  { valor: "planejamento", rotulo: "Planejamento", cor: "var(--rise-info)" },
  { valor: "em-andamento", rotulo: "Em Andamento", cor: "var(--rise-pos)" },
  { valor: "pausado", rotulo: "Pausado", cor: "var(--rise-warn)" },
  { valor: "concluido", rotulo: "Concluído", cor: "var(--rise-fg-3)" },
];

export interface Etapa {
  id: string;
  departamento_id: string;
  label: string;
  cor: string;
  ordem: number;
  status_base: StatusBase;
}

/** Ordena pelo status geral (na ordem do fluxo) e depois pela ordem dentro dele. */
export function ordenarEtapas<T extends Pick<Etapa, "status_base" | "ordem" | "label">>(etapas: T[]): T[] {
  const pos = (s: StatusBase) => STATUS_BASE.findIndex((b) => b.valor === s);
  return [...etapas].sort(
    (a, b) => pos(a.status_base) - pos(b.status_base) || a.ordem - b.ordem || a.label.localeCompare(b.label)
  );
}

/**
 * O que gravar na tarefa ao escolher uma etapa (ou nenhuma).
 * Sempre manda o status geral junto, para os gatilhos de "concluído em"
 * e de histórico rodarem.
 */
export function mudancaDeEtapa(
  etapa: Pick<Etapa, "id" | "status_base"> | null,
  statusAtual: string
): { etapa_id: string | null; status: string } {
  return etapa ? { etapa_id: etapa.id, status: etapa.status_base } : { etapa_id: null, status: statusAtual };
}

/** Troca a posição com a vizinha dentro do mesmo status geral. Devolve as ordens a gravar. */
export function moverEtapa(etapas: Etapa[], id: string, direcao: -1 | 1): Array<{ id: string; ordem: number }> {
  const alvo = etapas.find((e) => e.id === id);
  if (!alvo) return [];
  const grupo = ordenarEtapas(etapas.filter((e) => e.status_base === alvo.status_base));
  const i = grupo.findIndex((e) => e.id === id);
  const j = i + direcao;
  if (j < 0 || j >= grupo.length) return [];
  [grupo[i], grupo[j]] = [grupo[j], grupo[i]];
  return grupo
    .map((e, k) => ({ id: e.id, ordem: k + 1, antes: e.ordem }))
    .filter((x) => x.ordem !== x.antes)
    .map(({ id: eid, ordem }) => ({ id: eid, ordem }));
}
