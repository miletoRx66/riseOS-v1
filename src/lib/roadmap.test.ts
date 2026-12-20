import { describe, expect, it } from "vitest";
import {
  colunaDaRelease, colunaDoItem, colunaDoTrimestre, compromissoDaRelease, horizontes, opcoesTrimestre, somarTrimestres, trimestreDe,
} from "./roadmap";
import type { ReleaseBase } from "./releases";

const hoje = "2026-12-20";
const r = (p: Partial<ReleaseBase>): ReleaseBase => ({
  nome: "R", inicio: null, entrega_prevista: "2027-01-24", entrega_real: null, status: "planejada", ...p,
});

describe("horizontes", () => {
  it("trimestre atual, 2 seguintes e Horizonte (como no esboço de 2027)", () => {
    expect(horizontes(hoje).map((h) => [h.chave, h.rotulo, h.sub])).toEqual([
      ["2026-Q4", "Agora", "Q4 · out – dez 2026"],
      ["2027-Q1", "Q1 2027", "jan – mar 2027"],
      ["2027-Q2", "Q2 2027", "abr – jun 2027"],
      ["horizonte", "Horizonte", "H2 2027+"],
    ]);
    expect(horizontes("2027-02-01").map((h) => h.chave)).toEqual(["2027-Q1", "2027-Q2", "2027-Q3", "horizonte"]);
  });
  it("aritmética de trimestres", () => {
    expect(trimestreDe("2027-03-31")).toBe("2027-Q1");
    expect(somarTrimestres("2026-Q4", 1)).toBe("2027-Q1");
    expect(somarTrimestres("2027-Q1", -1)).toBe("2026-Q4");
  });
  it("coluna de um trimestre", () => {
    expect(colunaDoTrimestre("2026-Q2", hoje)).toBe("2026-Q4");
    expect(colunaDoTrimestre("2027-Q2", hoje)).toBe("2027-Q2");
    expect(colunaDoTrimestre("2027-Q3", hoje)).toBe("horizonte");
    expect(colunaDoTrimestre(null, hoje)).toBe("horizonte");
  });
});

describe("releases e itens", () => {
  it("release vai pelo trimestre da entrega", () => {
    expect(colunaDaRelease(r({}), hoje)).toBe("2027-Q1");
    expect(colunaDaRelease(r({ entrega_prevista: "2026-12-23", status: "em_desenvolvimento" }), hoje)).toBe("2026-Q4");
    expect(colunaDaRelease(r({ entrega_prevista: "2027-09-01" }), hoje)).toBe("horizonte");
  });
  it("entregue no passado e cancelada saem; atrasada do passado fica em Agora", () => {
    expect(colunaDaRelease(r({ entrega_prevista: "2026-08-01", entrega_real: "2026-08-02", status: "entregue" }), hoje)).toBeNull();
    expect(colunaDaRelease(r({ status: "cancelada" }), hoje)).toBeNull();
    expect(colunaDaRelease(r({ entrega_prevista: "2026-09-01", status: "em_desenvolvimento" }), hoje)).toBe("2026-Q4");
    expect(colunaDaRelease(r({ entrega_prevista: "2026-12-02", entrega_real: "2026-12-04", status: "entregue" }), hoje)).toBe("2026-Q4");
  });
  it("itens: descartado some; concluído passado some; aberto passado cai em Agora", () => {
    expect(colunaDoItem({ trimestre: "2027-Q1", situacao: "descartado" }, hoje)).toBeNull();
    expect(colunaDoItem({ trimestre: "2026-Q3", situacao: "concluido" }, hoje)).toBeNull();
    expect(colunaDoItem({ trimestre: "2026-Q3", situacao: "aberto" }, hoje)).toBe("2026-Q4");
    expect(colunaDoItem({ trimestre: null, situacao: "aberto" }, hoje)).toBe("horizonte");
  });
  it("compromisso da release e opções de trimestre", () => {
    expect(compromissoDaRelease("em_desenvolvimento")).toBe("comprometido");
    expect(compromissoDaRelease("planejada")).toBe("planejado");
    const ops = opcoesTrimestre(hoje, "2026-Q2");
    expect(ops[0].valor).toBe("2026-Q2");
    expect(ops[1].rotulo).toBe("Q4 2026 (atual)");
    expect(ops.at(-1)!.valor).toBe("");
  });
});
