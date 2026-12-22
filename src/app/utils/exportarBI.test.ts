import { describe, expect, it } from "vitest";
import { cortesDePagina, rgbParaHex } from "./exportarBI";

describe("rgbParaHex", () => {
  it("converte cores do navegador para hex", () => {
    expect(rgbParaHex("rgb(10, 10, 10)")).toBe("#0a0a0a");
    expect(rgbParaHex("rgba(255, 255, 255, 1)")).toBe("#ffffff");
    expect(rgbParaHex("#123abc")).toBe("#123abc");
    expect(rgbParaHex("oklch(1 0 0)")).toBe("#0a0a0a");
  });
});


describe("cortesDePagina", () => {
  it("não corta no meio de um bloco que cabe na página", () => {
    // página de 100px; bloco de 80 a 150 seria partido em 100 → corta antes dele (80 − 12)
    expect(cortesDePagina(250, 100, [{ top: 10, bottom: 70 }, { top: 80, bottom: 150 }])).toEqual([[0, 68], [68, 168], [168, 250]]);
  });
  it("bloco maior que a página é cortado mesmo", () => {
    expect(cortesDePagina(250, 100, [{ top: 50, bottom: 240 }])).toEqual([[0, 100], [100, 200], [200, 250]]);
  });
});
