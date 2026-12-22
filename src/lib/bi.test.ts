import { describe, expect, it } from "vitest";
import {
  competenciaValida, contarPor, indicadoresReleases, indicadoresSolicitacoes, indicadoresTarefas,
  rankingProdutos, rotuloCompetencia, serieAUM, trimestreDe, ultimosMeses,
} from "./bi";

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


describe("indicadores por departamento", () => {
  const hoje = "2026-12-22";
  it("tarefas", () => {
    const r = indicadoresTarefas([
      { status: "concluido", prazo: "2026-12-10", concluido_em: "2026-12-09T10:00:00Z" },
      { status: "concluido", prazo: "2026-12-10", concluido_em: "2026-12-12T10:00:00Z" },
      { status: "pendente", prazo: "2026-12-01" },
      { status: "em-andamento", prazo: "2026-12-25" },
      { status: "pendente", prazo: null },
    ], hoje);
    expect(r).toMatchObject({ total: 5, concluidas: 2, abertas: 3, atrasadas: 1, vencem7dias: 1, noPrazoPct: 50 });
  });
  it("solicitações", () => {
    const r = indicadoresSolicitacoes([
      { status: "aberta", prazo: "2026-12-01", criado_em: "2026-11-30T00:00:00Z", concluido_em: null },
      { status: "concluida", prazo: null, criado_em: "2026-12-01T00:00:00Z", concluido_em: "2026-12-04T00:00:00Z" },
    ], hoje);
    expect(r).toMatchObject({ abertas: 1, atrasadas: 1, concluidas: 1, medianaDias: 3 });
  });
  it("releases", () => {
    const r = indicadoresReleases([
      { status: "entregue", entrega_prevista: "2026-12-10", entrega_real: "2026-12-08" },
      { status: "entregue", entrega_prevista: "2026-12-10", entrega_real: "2026-12-14" },
      { status: "planejada", entrega_prevista: "2026-12-01", entrega_real: null, p0: true },
      { status: "em_desenvolvimento", entrega_prevista: "2027-01-10", entrega_real: null },
      { status: "cancelada", entrega_prevista: "2026-12-01", entrega_real: null },
    ], hoje);
    expect(r).toMatchObject({ total: 4, entregues: 2, atrasadas: 1, proximas30: 1, p0Pendentes: 1, noPrazoPct: 50, atrasoMedioDias: 2 });
  });
  it("utilitários", () => {
    expect(trimestreDe("2026-11-03")).toBe("2026-T4");
    expect(ultimosMeses("2026-02-10", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(contarPor([{ s: "a" }, { s: "a" }], (x) => x.s, ["b", "a"])).toEqual([{ chave: "b", total: 0 }, { chave: "a", total: 2 }]);
  });
});
