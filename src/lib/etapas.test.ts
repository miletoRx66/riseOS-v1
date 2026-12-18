import { describe, expect, it } from "vitest";
import { moverEtapa, mudancaDeEtapa, ordenarEtapas, type Etapa } from "./etapas";

const e = (id: string, status_base: Etapa["status_base"], ordem: number): Etapa => ({
  id,
  departamento_id: "mkt",
  label: id,
  cor: "#14E9BC",
  ordem,
  status_base,
});

describe("ordenarEtapas", () => {
  it("segue a ordem do fluxo e depois a ordem interna", () => {
    const r = ordenarEtapas([e("pub", "concluido", 1), e("rev", "em-andamento", 2), e("brief", "planejamento", 1), e("prod", "em-andamento", 1)]);
    expect(r.map((x) => x.id)).toEqual(["brief", "prod", "rev", "pub"]);
  });
});

describe("mudancaDeEtapa", () => {
  it("manda o status geral da etapa junto", () => {
    expect(mudancaDeEtapa({ id: "x", status_base: "concluido" }, "em-andamento")).toEqual({ etapa_id: "x", status: "concluido" });
  });
  it("sem etapa mantém o status atual", () => {
    expect(mudancaDeEtapa(null, "pausado")).toEqual({ etapa_id: null, status: "pausado" });
  });
});

describe("moverEtapa", () => {
  const lista = [e("a", "em-andamento", 1), e("b", "em-andamento", 2), e("c", "em-andamento", 3), e("z", "planejamento", 1)];
  it("troca com a vizinha do mesmo status geral", () => {
    expect(moverEtapa(lista, "b", -1)).toEqual([
      { id: "b", ordem: 1 },
      { id: "a", ordem: 2 },
    ]);
  });
  it("não atravessa para outro status geral", () => {
    expect(moverEtapa(lista, "a", -1)).toEqual([]);
    expect(moverEtapa(lista, "z", 1)).toEqual([]);
  });
});
