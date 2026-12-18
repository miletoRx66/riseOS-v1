import { describe, it, expect } from "vitest";
import { extrairMencoes, separarMencoes, termoEmDigitacao, sugerirAlvos, type AlvoMencao } from "./mencoes";

const alvos: AlvoMencao[] = [
  { tipo: "usuario", id: "u1", nome: "Ana Lima" },
  { tipo: "usuario", id: "u2", nome: "Ana" },
  { tipo: "usuario", id: "u3", nome: "André Souza" },
  { tipo: "departamento", id: "mkt", nome: "Marketing" },
];

describe("mencoes", () => {
  it("prefere o nome mais longo", () => {
    expect(extrairMencoes("oi @Ana Lima, tudo?", alvos).mencoes).toEqual(["u1"]);
  });
  it("reconhece nome curto quando é o que foi escrito", () => {
    expect(extrairMencoes("@Ana pode ver?", alvos).mencoes).toEqual(["u2"]);
  });
  it("ignora acento e caixa", () => {
    expect(extrairMencoes("@andre souza e @MARKETING", alvos)).toEqual({ mencoes: ["u3"], departamentos_mencionados: ["mkt"] });
  });
  it("não confunde e-mail nem nome emendado", () => {
    expect(extrairMencoes("ana@Marketing.com @Anabela", alvos)).toEqual({ mencoes: [], departamentos_mencionados: [] });
  });
  it("sem repetição", () => {
    expect(extrairMencoes("@Ana @Ana", alvos).mencoes).toEqual(["u2"]);
  });
  it("separa trechos preservando o texto", () => {
    const t = separarMencoes("fala @Marketing!", alvos);
    expect(t.map((x) => x.texto).join("")).toBe("fala @Marketing!");
    expect(t[1].alvo?.id).toBe("mkt");
  });
  it("detecta termo em digitação", () => {
    expect(termoEmDigitacao("olá @an", 7)).toEqual({ inicio: 4, termo: "an" });
    expect(termoEmDigitacao("x@an", 4)).toBeNull();
    expect(termoEmDigitacao("sem arroba", 5)).toBeNull();
  });
  it("sugere por início de qualquer palavra", () => {
    expect(sugerirAlvos("sou", alvos).map((a) => a.id)).toEqual(["u3"]);
  });
});
