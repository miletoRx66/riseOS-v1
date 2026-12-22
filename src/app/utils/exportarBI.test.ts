import { describe, expect, it } from "vitest";
import { rgbParaHex } from "./exportarBI";

describe("rgbParaHex", () => {
  it("converte cores do navegador para hex", () => {
    expect(rgbParaHex("rgb(10, 10, 10)")).toBe("#0a0a0a");
    expect(rgbParaHex("rgba(255, 255, 255, 1)")).toBe("#ffffff");
    expect(rgbParaHex("#123abc")).toBe("#123abc");
    expect(rgbParaHex("oklch(1 0 0)")).toBe("#0a0a0a");
  });
});
