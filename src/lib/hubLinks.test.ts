import { describe, expect, it } from "vitest";
import { filtrarLinks, moverLink, normalizarUrl, urlCurta, type HubLinkBase } from "./hubLinks";

const link = (id: string, ordem: number, extra: Partial<HubLinkBase> = {}): HubLinkBase => ({
  id,
  nome: id,
  descricao: "",
  url: null,
  categoria: "Geral",
  departamento_id: null,
  ordem,
  ...extra,
});

describe("normalizarUrl", () => {
  it("aceita http(s) e completa https:// quando falta", () => {
    expect(normalizarUrl("https://a.com/x?y=1")).toEqual({ url: "https://a.com/x?y=1" });
    expect(normalizarUrl("  site.com.br/abc ")).toEqual({ url: "https://site.com.br/abc" });
    expect(normalizarUrl("http://a.com")).toEqual({ url: "http://a.com" });
  });

  it("vazio vira link em breve", () => {
    expect(normalizarUrl("   ")).toEqual({ url: null });
  });

  it("recusa esquemas perigosos e endereços inválidos", () => {
    expect(normalizarUrl("javascript:alert(1)")).toHaveProperty("erro");
    expect(normalizarUrl("JavaScript:alert(1)")).toHaveProperty("erro");
    expect(normalizarUrl("data:text/html,oi")).toHaveProperty("erro");
    expect(normalizarUrl("ftp://a.com")).toHaveProperty("erro");
    expect(normalizarUrl("a b.com")).toHaveProperty("erro");
    expect(normalizarUrl("semponto")).toHaveProperty("erro");
  });
});

describe("filtrarLinks", () => {
  it("busca sem acento em nome, descrição e categoria", () => {
    const links = [
      link("Cockpit", 1, { categoria: "Operações" }),
      link("Drive", 2, { descricao: "Documentos e planilhas" }),
    ];
    expect(filtrarLinks(links, "operacoes").map((l) => l.id)).toEqual(["Cockpit"]);
    expect(filtrarLinks(links, "PLANILHA").map((l) => l.id)).toEqual(["Drive"]);
    expect(filtrarLinks(links, "")).toHaveLength(2);
  });
});

describe("moverLink", () => {
  it("troca a ordem com o vizinho", () => {
    const g = [link("a", 10), link("b", 20), link("c", 30)];
    expect(moverLink(g, "b", -1)).toEqual([
      { id: "b", ordem: 10 },
      { id: "a", ordem: 20 },
    ]);
    expect(moverLink(g, "a", -1)).toEqual([]);
    expect(moverLink(g, "c", 1)).toEqual([]);
  });

  it("renumera quando as ordens empatam", () => {
    const g = [link("a", 0), link("b", 0), link("c", 0)];
    const r = moverLink(g, "c", -1);
    const final = Object.fromEntries(g.map((l) => [l.id, r.find((x) => x.id === l.id)?.ordem ?? l.ordem]));
    expect([...g].sort((x, y) => final[x.id] - final[y.id]).map((l) => l.id)).toEqual(["a", "c", "b"]);
  });
});

it("urlCurta", () => {
  expect(urlCurta("https://v2.risefinance.com.br/?redirect=%2Fprodutos")).toBe("v2.risefinance.com.br");
  expect(urlCurta("https://a.com/docs/x#y")).toBe("a.com/docs/x");
});
