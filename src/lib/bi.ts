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
