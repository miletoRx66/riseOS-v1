import { describe, expect, it } from "vitest";
import { competenciaValida, rankingProdutos, rotuloCompetencia, serieAUM } from "./bi";

const s = (produto_id: string, competencia: string, aum: number, aportes: number, resgates: number) =>
  ({ produto_id, competencia, aum_total: aum, total_aportes: aportes, total_resgates: resgates });

describe("competências", () => {
  it("só aceita AAAA-MM", () => {
    expect(competenciaValida("2026-07")).toBe(true);
    expect(competenciaValida("Julho")).toBe(false);
    expect(competenciaValida("2026-13")).toBe(false);
    expect(rotuloCompetencia("2026-12")).toBe("Dez/26");
    expect(rotuloCompetencia("2026-12", true)).toBe("Dez/2026");
  });
});

describe("série de AUM", () => {
  const dados = [
    s("a", "2026-06", 100, 120, 30), s("a", "2026-07", 110, 130, 30), s("a", "2026-08", 105, 130, 40),
    s("b", "2026-07", 50, 50, 0), s("b", "2026-08", 60, 58, 0),
    s("a", "Julho", 999, 999, 0), // competência inválida: ignorada
  ];
  const serie = serieAUM(dados);

  it("ignora competências inválidas e ordena por mês", () => {
    expect(serie.map((p) => p.competencia)).toEqual(["2026-06", "2026-07", "2026-08"]);
    expect(serie.at(-1)!.aum).toBe(165);
  });
  it("fluxo do mês é a diferença dos acumulados; produto novo entra com o acumulado", () => {
    expect(serie[0].captacaoLiquida).toBeNull();
    expect(serie[1].aportesMes).toBe(10 + 50);
    expect(serie[1].captacaoLiquida).toBe(60);
    expect(serie[2].aportesMes).toBe(8);
    expect(serie[2].resgatesMes).toBe(10);
    expect(serie[2].captacaoLiquida).toBe(-2);
  });
  it("rentabilidade = AUM − (aportes − resgates) e variação mensal", () => {
    expect(serie[0].investido).toBe(90);
    expect(serie[0].rentabilidade).toBe(10);
    expect(serie[1].variacaoPct).toBeCloseTo(60);
  });
  it("preenche lacuna no meio da série, mas não depois do último lançamento", () => {
    const comLacuna = serieAUM([
      s("a", "2026-06", 10, 10, 0), s("a", "2026-08", 12, 11, 0),
      s("b", "2026-06", 5, 5, 0), s("b", "2026-07", 5, 5, 0),
    ]);
    expect(comLacuna[1]).toMatchObject({ aum: 15, produtos: 2, estimados: 1 });
    expect(comLacuna[2]).toMatchObject({ aum: 12, produtos: 1, estimados: 0, aportesMes: 1 });
  });
});

describe("ranking de produtos", () => {
  it("participação e variação contra o mês anterior", () => {
    const r = rankingProdutos([s("a", "2026-07", 100, 0, 0), s("a", "2026-08", 150, 0, 0), s("b", "2026-08", 50, 0, 0)], "2026-08");
    expect(r.map((x) => x.produto_id)).toEqual(["a", "b"]);
    expect(r[0].participacao).toBe(75);
    expect(r[0].variacaoPct).toBe(50);
    expect(r[1].variacaoPct).toBeNull();
  });
});
