import { describe, expect, it } from "vitest";
import { formatBRL, formatBRLCompact, paraData } from "./format";

// Intl usa espaço não separável entre "R$" e o valor
const norm = (s: string) => s.replace(/ /g, " ");

describe("formatBRL", () => {
  it("formata em reais com centavos", () => {
    expect(norm(formatBRL(1234.5))).toBe("R$ 1.234,50");
  });
});

describe("formatBRLCompact", () => {
  it("abrevia bilhões, milhões e milhares", () => {
    expect(formatBRLCompact(2_500_000_000)).toBe("R$ 2,5B");
    expect(formatBRLCompact(1_200_000)).toBe("R$ 1,2M");
    expect(formatBRLCompact(45_000)).toBe("R$ 45K");
  });

  it("mostra valores pequenos sem abreviar", () => {
    expect(norm(formatBRLCompact(950))).toBe("R$ 950");
  });
});

describe("paraData", () => {
  it("lê datas sem horário no fuso local, sem voltar um dia", () => {
    const d = paraData("2026-12-15");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 15]);
  });

  it("mantém timestamps completos", () => {
    expect(paraData("2026-12-15T10:00:00Z").toISOString()).toBe("2026-12-15T10:00:00.000Z");
  });
});
