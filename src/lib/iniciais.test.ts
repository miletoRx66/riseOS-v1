import { describe, expect, it } from "vitest";
import { iniciais } from "./iniciais";

describe("iniciais", () => {
  it("usa o primeiro e o último nome", () => {
    expect(iniciais("Andre Mileto")).toBe("AM");
    expect(iniciais("ana maria de souza")).toBe("AS");
  });
  it("ignora partículas e espaços extras", () => {
    expect(iniciais("  João   da Silva ")).toBe("JS");
  });
  it("nome de uma palavra usa duas letras; vazio vira ?", () => {
    expect(iniciais("Admin")).toBe("AD");
    expect(iniciais("")).toBe("?");
    expect(iniciais(null)).toBe("?");
  });
  it("mantém acentos", () => {
    expect(iniciais("Érica Ávila")).toBe("ÉÁ");
  });
});
