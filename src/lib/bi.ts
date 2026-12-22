// Indicadores de AUM do BI, calculados a partir dos snapshots mensais (fin_snapshots).
// Em cada snapshot, aportes e resgates são ACUMULADOS desde o início do produto,
// então o fluxo do mês é a diferença para o snapshot anterior do mesmo produto.

export interface SnapshotAUM {
  produto_id: string;
  competencia: string;
  aum_total: number | string;
  total_aportes: number | string;
  total_resgates: number | string;
}

export interface PontoAUM {
  competencia: string;
  label: string;
  aum: number;
  /** Aportes − resgates acumulados (capital líquido que ficou nos produtos). */
  investido: number;
  /** AUM − capital investido: o que os produtos renderam até aqui. */
  rentabilidade: number;
  /** Fluxo do mês (null no primeiro mês da série, que não tem base de comparação). */
  aportesMes: number | null;
  resgatesMes: number | null;
  captacaoLiquida: number | null;
  /** Variação do AUM contra o mês anterior, em % (null no primeiro mês). */
  variacaoPct: number | null;
  produtos: number;
  /** Produtos sem lançamento no mês que foram preenchidos com o último valor conhecido. */
  estimados: number;
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export const competenciaValida = (c: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(c);

export function rotuloCompetencia(c: string, longo = false): string {
  if (!competenciaValida(c)) return c;
  const [a, m] = c.split("-");
  return longo ? `${MESES[Number(m) - 1]}/${a}` : `${MESES[Number(m) - 1]}/${a.slice(2)}`;
}

const n = (v: number | string) => Number(v) || 0;

/**
 * Série mensal consolidada. Ignora competências inválidas (ex.: "Julho").
 * Se um produto pula um mês e volta depois, o mês sem lançamento usa o último
 * valor conhecido (marcado em `estimados`); depois do último lançamento o produto
 * sai da soma (encerrado ou parado de reportar).
 */
export function serieAUM(snaps: SnapshotAUM[]): PontoAUM[] {
  const validos = snaps.filter((s) => competenciaValida(s.competencia));
  const meses = [...new Set(validos.map((s) => s.competencia))].sort();
  if (!meses.length) return [];

  const porProduto = new Map<string, Map<string, SnapshotAUM>>();
  for (const s of validos) {
    if (!porProduto.has(s.produto_id)) porProduto.set(s.produto_id, new Map());
    porProduto.get(s.produto_id)!.set(s.competencia, s);
  }

  const pontos: PontoAUM[] = [];
  meses.forEach((mes, i) => {
    let aum = 0, aportes = 0, resgates = 0, aportesMes = 0, resgatesMes = 0, produtos = 0, estimados = 0;
    for (const serie of porProduto.values()) {
      const doProduto = [...serie.keys()].sort();
      const primeiro = doProduto[0], ultimo = doProduto[doProduto.length - 1];
      if (mes < primeiro || mes > ultimo) continue;
      let atual = serie.get(mes);
      if (!atual) {
        const anterior = doProduto.filter((c) => c < mes).at(-1)!;
        atual = serie.get(anterior)!;
        estimados++;
      }
      produtos++;
      aum += n(atual.aum_total);
      aportes += n(atual.total_aportes);
      resgates += n(atual.total_resgates);
      if (i > 0) {
        const base = doProduto.filter((c) => c < mes).at(-1);
        const ref = base ? serie.get(base)! : null;
        aportesMes += n(atual.total_aportes) - (ref ? n(ref.total_aportes) : 0);
        resgatesMes += n(atual.total_resgates) - (ref ? n(ref.total_resgates) : 0);
      }
    }
    const anterior = pontos[i - 1];
    pontos.push({
      competencia: mes,
      label: rotuloCompetencia(mes),
      aum,
      investido: aportes - resgates,
      rentabilidade: aum - (aportes - resgates),
      aportesMes: i > 0 ? aportesMes : null,
      resgatesMes: i > 0 ? resgatesMes : null,
      captacaoLiquida: i > 0 ? aportesMes - resgatesMes : null,
      variacaoPct: anterior && anterior.aum !== 0 ? ((aum - anterior.aum) / Math.abs(anterior.aum)) * 100 : null,
      produtos,
      estimados,
    });
  });
  return pontos;
}

/** AUM por produto no mês, com participação e variação contra o mês anterior. */
export function rankingProdutos(snaps: SnapshotAUM[], competencia: string) {
  const validos = snaps.filter((s) => competenciaValida(s.competencia));
  const doMes = validos.filter((s) => s.competencia === competencia);
  const anteriores = [...new Set(validos.map((s) => s.competencia))].filter((c) => c < competencia).sort();
  const mesAnterior = anteriores.at(-1);
  const total = doMes.reduce((t, s) => t + n(s.aum_total), 0);
  return doMes
    .map((s) => {
      const ant = mesAnterior ? validos.find((x) => x.produto_id === s.produto_id && x.competencia === mesAnterior) : undefined;
      const aum = n(s.aum_total);
      return {
        produto_id: s.produto_id,
        aum,
        participacao: total !== 0 ? (aum / total) * 100 : 0,
        variacaoPct: ant && n(ant.aum_total) !== 0 ? ((aum - n(ant.aum_total)) / Math.abs(n(ant.aum_total))) * 100 : null,
      };
    })
    .sort((a, b) => b.aum - a.aum);
}

// ── Indicadores por departamento ─────────────────────────────────────────────

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate.slice(0, 10)}T00:00:00Z`) - Date.parse(`${de.slice(0, 10)}T00:00:00Z`)) / 86_400_000);

const mediana = (xs: number[]) => {
  if (!xs.length) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/** Tarefas: abertas, atrasadas, concluídas e % entregue no prazo (entre as concluídas com prazo). */
export function indicadoresTarefas(
  ts: { status: string; prazo: string | null; concluido_em?: string | null }[],
  hoje: string,
) {
  const concluidas = ts.filter((t) => t.status === "concluido");
  const abertas = ts.filter((t) => t.status !== "concluido");
  const atrasadas = abertas.filter((t) => t.prazo && t.prazo.slice(0, 10) < hoje);
  const comPrazo = concluidas.filter((t) => t.prazo && t.concluido_em);
  const noPrazo = comPrazo.filter((t) => t.concluido_em!.slice(0, 10) <= t.prazo!.slice(0, 10));
  const em7 = abertas.filter((t) => t.prazo && t.prazo.slice(0, 10) >= hoje && diasEntre(hoje, t.prazo) <= 7);
  return {
    total: ts.length,
    abertas: abertas.length,
    concluidas: concluidas.length,
    atrasadas: atrasadas.length,
    vencem7dias: em7.length,
    conclusaoPct: ts.length ? (concluidas.length / ts.length) * 100 : 0,
    noPrazoPct: comPrazo.length ? (noPrazo.length / comPrazo.length) * 100 : null,
  };
}

/** Solicitações recebidas: em aberto, atrasadas e mediana de dias até concluir. */
export function indicadoresSolicitacoes(
  ss: { status: string; prazo: string | null; criado_em: string; concluido_em: string | null }[],
  hoje: string,
) {
  const abertas = ss.filter((s) => ["aberta", "em_andamento", "aguardando"].includes(s.status));
  const concluidas = ss.filter((s) => s.status === "concluida" && s.concluido_em);
  return {
    total: ss.length,
    abertas: abertas.length,
    atrasadas: abertas.filter((s) => s.prazo && s.prazo < hoje).length,
    concluidas: concluidas.length,
    medianaDias: mediana(concluidas.map((s) => Math.max(0, diasEntre(s.criado_em, s.concluido_em!)))),
  };
}

/** Releases (canceladas fora): entregues, no prazo, atrasadas, próximas 30 dias. */
export function indicadoresReleases(
  rs: { status: string; entrega_prevista: string; entrega_real: string | null; p0?: boolean }[],
  hoje: string,
) {
  const ativas = rs.filter((r) => r.status !== "cancelada");
  const entregues = ativas.filter((r) => r.status === "entregue");
  const comData = entregues.filter((r) => r.entrega_real);
  const noPrazo = comData.filter((r) => r.entrega_real! <= r.entrega_prevista);
  const pendentes = ativas.filter((r) => r.status !== "entregue");
  const atrasadas = pendentes.filter((r) => r.entrega_prevista < hoje);
  const proximas = pendentes.filter((r) => r.entrega_prevista >= hoje && diasEntre(hoje, r.entrega_prevista) <= 30);
  return {
    total: ativas.length,
    entregues: entregues.length,
    pendentes: pendentes.length,
    atrasadas: atrasadas.length,
    proximas30: proximas.length,
    p0Pendentes: pendentes.filter((r) => r.p0).length,
    noPrazoPct: comData.length ? (noPrazo.length / comData.length) * 100 : null,
    atrasoMedioDias: comData.length
      ? comData.reduce((t, r) => t + Math.max(0, diasEntre(r.entrega_prevista, r.entrega_real!)), 0) / comData.length
      : null,
  };
}

/** Trimestre "AAAA-Tn" de uma data AAAA-MM-DD. */
export const trimestreDe = (d: string) => `${d.slice(0, 4)}-T${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;

/** Contagem por chave, na ordem dada (chaves ausentes entram com 0). */
export function contarPor<T>(xs: T[], chave: (x: T) => string, ordem?: string[]) {
  const m = new Map<string, number>();
  for (const k of ordem ?? []) m.set(k, 0);
  for (const x of xs) m.set(chave(x), (m.get(chave(x)) ?? 0) + 1);
  return [...m].map(([k, v]) => ({ chave: k, total: v }));
}

/** Últimos `n` meses (AAAA-MM) terminando no mês de `hoje`. */
export function ultimosMeses(hoje: string, n: number): string[] {
  const [a, m] = hoje.split("-").map(Number);
  const base = a * 12 + (m - 1);
  return Array.from({ length: n }, (_, i) => {
    const t = base - (n - 1 - i);
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  });
}
