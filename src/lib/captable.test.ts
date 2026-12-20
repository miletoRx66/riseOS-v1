import { describe, expect, it } from "vitest";
import { converter, marcos, mesesEntre, participacoes, saldos, simularRodada, totalCotas, vestido } from "./captable";

describe("saldos e participação", () => {
  const s = saldos([
    { socio_id: "a", cotas: 600 }, { socio_id: "b", cotas: "400" },
    { socio_id: "a", cotas: -100 }, { socio_id: "c", cotas: 100 },
  ]);
  it("soma o livro", () => {
    expect(Object.fromEntries(s)).toEqual({ a: 500, b: 400, c: 100 });
    expect(totalCotas(s)).toBe(1000);
    expect(participacoes(s).get("a")).toBeCloseTo(50);
  });
});

describe("vesting", () => {
  const p = { cotas_outorgadas: 48, inicio: "2025-01-15", meses_total: 48, cliff_meses: 12, frequencia: "mensal" as const };
  it("nada antes do cliff, depois proporcional", () => {
    expect(vestido(p, "2025-12-31")).toBe(0);
    expect(vestido(p, "2026-01-15")).toBe(12);
    expect(vestido(p, "2026-02-14")).toBe(12);
    expect(vestido(p, "2026-02-15")).toBe(13);
    expect(vestido(p, "2030-01-01")).toBe(48);
  });
  it("trimestral e anual liberam em degraus", () => {
    expect(vestido({ ...p, frequencia: "trimestral" }, "2026-03-20")).toBe(12); // 14 meses → degrau de 12
    expect(vestido({ ...p, frequencia: "anual" }, "2027-01-14")).toBe(12);
    expect(vestido({ ...p, frequencia: "anual" }, "2027-01-15")).toBe(24);
  });
  it("marcos e meses", () => {
    expect(marcos(p)).toEqual({ cliff: "2026-01-15", fim: "2029-01-15" });
    expect(marcos({ ...p, inicio: "2025-01-31", cliff_meses: 1 }).cliff).toBe("2025-02-28");
    expect(mesesEntre("2025-01-31", "2025-02-28")).toBe(0);
  });
});

describe("rodada", () => {
  it("preço pelo pre-money e diluição", () => {
    const atual = new Map([["a", 600], ["b", 400]]);
    const r = simularRodada(atual, 10_000_000, [{ socio_id: "x", valor: 2_500_000 }])!;
    expect(r.preco).toBe(10_000);
    expect(r.cotasEmitidas).toBe(250);
    expect(r.postMoney).toBe(12_500_000);
    expect(r.depois.get("x")).toBeCloseTo(20);
    expect(r.depois.get("a")).toBeCloseTo(48);
    expect(r.diluicao.get("a")).toBeCloseTo(-12);
  });
  it("sem cotas atuais não simula", () => {
    expect(simularRodada(new Map(), 1, [{ socio_id: "x", valor: 1 }])).toBeNull();
  });
  it("conversão de moeda", () => {
    expect(converter(500, "USD", { cotacao_usd: 5, btc_usd: 100_000 })).toBe(100);
    expect(converter(500_000, "BTC", { cotacao_usd: 5, btc_usd: 100_000 })).toBe(1);
  });
});
