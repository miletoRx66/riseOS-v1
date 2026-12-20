import { describe, expect, it } from "vitest";
import { contarPorCanal, estaAtrasado, indicadoresSocial, socialParaCsv, type ConteudoBase } from "./social";

const c = (data: string, status: ConteudoBase["status"], canais: string[] = []): ConteudoBase => ({ data, status, canais });

describe("social", () => {
  const lista = [
    c("2026-12-02", "publicado", ["ig"]),
    c("2026-12-10", "design", ["ig", "li"]),
    c("2026-12-22", "agendado", ["li"]),
    c("2026-12-24", "roteirizando"),
    c("2027-01-05", "design_ok", ["ig"]),
  ];
  it("indicadores do mês, atrasos e próximos 7 dias", () => {
    const k = indicadoresSocial(lista, "2026-12-20", "2026-12");
    expect(k).toEqual({ noMes: 4, publicadosNoMes: 1, agendados: 1, emProducao: 3, atrasados: 1, proximos7: 2 });
  });
  it("publicado nunca está atrasado", () => {
    expect(estaAtrasado(c("2026-01-01", "publicado"), "2026-12-20")).toBe(false);
    expect(estaAtrasado(c("2026-12-19", "agendado"), "2026-12-20")).toBe(true);
  });
  it("conta por canal", () => {
    expect(Object.fromEntries(contarPorCanal(lista))).toEqual({ ig: 3, li: 2 });
  });
  it("csv", () => {
    const csv = socialParaCsv([{ data: "2026-12-22", hora: "18:00:00", titulo: "Post; teste", status: "agendado", canais: ["Instagram", "X"],
      formato: "Reels", objetivo: null, responsavel: null, legenda: null, link_publicacao: null }]);
    expect(csv).toContain('22/12/2026;18:00;"Post; teste";Agendado;Instagram, X;Reels;;;;');
  });
});
