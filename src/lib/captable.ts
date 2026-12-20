// Regras puras da Cap Table (migration 032). Datas "AAAA-MM-DD".

export type TipoTitular = "fundador" | "investidor" | "colaborador" | "conselheiro" | "pool" | "outro";
export type TipoMovimento = "emissao" | "rodada" | "transferencia" | "vesting" | "ajuste" | "cancelamento";
export type Frequencia = "mensal" | "trimestral" | "anual";
export type Moeda = "BRL" | "USD" | "BTC";

export const TIPOS_TITULAR: Record<TipoTitular, { rotulo: string; cor: string }> = {
  fundador: { rotulo: "Fundador", cor: "#4ACEAD" },
  investidor: { rotulo: "Investidor", cor: "#2563EB" },
  colaborador: { rotulo: "Colaborador", cor: "#D97706" },
  conselheiro: { rotulo: "Conselheiro", cor: "#7C3AED" },
  pool: { rotulo: "Pool / tesouraria", cor: "#64748B" },
  outro: { rotulo: "Outro", cor: "#DB2777" },
};
export const TIPOS_MOVIMENTO: Record<TipoMovimento, string> = {
  emissao: "Emissão", rodada: "Rodada", transferencia: "Transferência", vesting: "Exercício de vesting",
  ajuste: "Ajuste", cancelamento: "Cancelamento",
};
export const FREQUENCIAS: Record<Frequencia, { rotulo: string; passo: number }> = {
  mensal: { rotulo: "Mensal", passo: 1 }, trimestral: { rotulo: "Trimestral", passo: 3 }, anual: { rotulo: "Anual", passo: 12 },
};

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Saldo de cotas por titular (soma do livro de movimentos). */
export function saldos(movs: { socio_id: string; cotas: number | string }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of movs) m.set(x.socio_id, r6((m.get(x.socio_id) ?? 0) + Number(x.cotas)));
  return m;
}

export const totalCotas = (s: Map<string, number>) => r6([...s.values()].reduce((a, b) => a + b, 0));

/** Participação % (0–100) de cada titular com saldo > 0. */
export function participacoes(s: Map<string, number>): Map<string, number> {
  const t = totalCotas(s);
  return new Map([...s].filter(([, c]) => c > 0).map(([id, c]) => [id, t > 0 ? (c / t) * 100 : 0]));
}

export interface PlanoBase {
  cotas_outorgadas: number | string;
  inicio: string;
  meses_total: number;
  cliff_meses: number;
  frequencia: Frequencia;
}

/** Meses completos entre duas datas (como no banco). */
export function mesesEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

/** Cotas liberadas (vestidas) numa data — mesmo cálculo de captable_vestido. */
export function vestido(p: PlanoBase, data: string): number {
  const meses = mesesEntre(p.inicio, data);
  if (meses <= 0 || meses < p.cliff_meses) return 0;
  const passo = FREQUENCIAS[p.frequencia].passo;
  const m = Math.floor(meses / passo) * passo;
  return r6((Number(p.cotas_outorgadas) * Math.min(p.meses_total, m)) / p.meses_total);
}

/** Data em que o cliff termina e data final do vesting. */
export function marcos(p: PlanoBase): { cliff: string; fim: string } {
  const somarMeses = (iso: string, n: number) => {
    const [a, m, d] = iso.split("-").map(Number);
    const t = a * 12 + (m - 1) + n;
    const ano = Math.floor(t / 12), mes = (t % 12) + 1;
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
  };
  return { cliff: somarMeses(p.inicio, p.cliff_meses), fim: somarMeses(p.inicio, p.meses_total) };
}

/**
 * Simulação de rodada: preço por cota = pre-money ÷ cotas atuais.
 * Devolve cotas novas por investidor e a participação de todos depois.
 */
export function simularRodada(atual: Map<string, number>, preMoney: number, alocacoes: { socio_id: string; valor: number }[]) {
  const antes = totalCotas(atual);
  if (antes <= 0 || preMoney <= 0) return null;
  const preco = preMoney / antes;
  const novas = new Map<string, number>();
  for (const a of alocacoes) if (a.valor > 0) novas.set(a.socio_id, r6((novas.get(a.socio_id) ?? 0) + a.valor / preco));
  const depois = new Map(atual);
  for (const [id, c] of novas) depois.set(id, r6((depois.get(id) ?? 0) + c));
  const captado = alocacoes.reduce((s, a) => s + (a.valor > 0 ? a.valor : 0), 0);
  const pAntes = participacoes(atual);
  const pDepois = participacoes(depois);
  return {
    preco, captado, postMoney: preMoney + captado,
    cotasEmitidas: r6([...novas.values()].reduce((a, b) => a + b, 0)),
    novas, depois: pDepois,
    diluicao: new Map([...pAntes].map(([id, p]) => [id, (pDepois.get(id) ?? 0) - p])),
  };
}

/** Converte um valor em BRL para a moeda escolhida (cotações manuais da configuração). */
export function converter(brl: number, moeda: Moeda, cfg: { cotacao_usd: number; btc_usd: number }): number {
  if (moeda === "BRL") return brl;
  const usd = brl / cfg.cotacao_usd;
  return moeda === "USD" ? usd : usd / cfg.btc_usd;
}

export function formatarMoeda(v: number, moeda: Moeda, compacto = false): string {
  if (moeda === "BTC") return `₿ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}`;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: moeda, notation: compacto ? "compact" : "standard", maximumFractionDigits: compacto ? 1 : 2,
  }).format(v);
}

export const formatarCotas = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
export const formatarPct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
