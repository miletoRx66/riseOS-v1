import { describe, expect, it } from "vitest";
import {
  diasDaSemana, estaAtrasada, gradeDoMes, indicadoresPorProjeto, indicadoresReleases, inicioDaSemana, porDia, rotuloRelease, textoDuracao,
  type ReleaseBase,
} from "./releases";

const r = (p: Partial<ReleaseBase>): ReleaseBase => ({
  nome: "R", inicio: null, entrega_prevista: "2026-12-18", entrega_real: null, status: "planejada", ...p,
});

describe("semana e mês", () => {
  it("semana começa na segunda", () => {
    expect(inicioDaSemana("2026-12-20")).toBe("2026-12-14"); // domingo
    expect(inicioDaSemana("2026-12-14")).toBe("2026-12-14");
    expect(diasDaSemana("2026-12-17")).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
  });
  it("grade do mês cobre do primeiro ao último dia", () => {
    const g = gradeDoMes(2026, 12);
    expect(g[0][0]).toBe("2026-11-30");
    expect(g.flat()).toContain("2026-12-31");
    expect(g.every((s) => s.length === 7)).toBe(true);
    expect(gradeDoMes(2026, 2).flat()).toContain("2026-02-28");
  });
});

describe("indicadores", () => {
  const lista = [
    r({ inicio: "2026-11-02", entrega_prevista: "2026-11-16", entrega_real: "2026-11-16", status: "entregue" }),
    r({ inicio: "2026-11-16", entrega_prevista: "2026-11-30", entrega_real: "2026-12-04", status: "entregue" }),
    r({ inicio: "2026-12-07", entrega_prevista: "2026-12-18", status: "em_desenvolvimento" }),
    r({ entrega_prevista: "2027-01-08", status: "planejada" }),
    r({ entrega_prevista: "2026-12-10", status: "adiada" }),
  ];
  it("velocidade média, pontualidade, atrasos e próxima", () => {
    const k = indicadoresReleases(lista, "2026-12-20");
    expect(k.total).toBe(5);
    expect(k.entregues).toBe(2);
    expect(k.velocidadeMediaDias).toBe(16); // (14 + 18) / 2
    expect(k.pontualidade).toBe(50);
    expect(k.atrasadas).toBe(1);
    expect(k.emDesenvolvimento).toBe(1);
    expect(k.proxima?.entrega_prevista).toBe("2027-01-08");
  });
  it("sem entregas não inventa número", () => {
    const k = indicadoresReleases([r({})], "2026-12-01");
    expect(k.velocidadeMediaDias).toBeNull();
    expect(k.pontualidade).toBeNull();
  });
  it("adiada não é atraso; entregue aparece na data real", () => {
    expect(estaAtrasada(r({ status: "adiada", entrega_prevista: "2026-01-01" }), "2026-12-20")).toBe(false);
    const m = porDia([lista[1]]);
    expect(m.get("2026-12-04")).toHaveLength(1);
  });
  it("texto da duração", () => {
    expect(textoDuracao(14)).toBe("14 dias (2 semanas)");
    expect(textoDuracao(10)).toBe("10 dias (1,4 semanas)");
  });
});

describe("por projeto", () => {
  it("separa os indicadores e esconde projeto sem release", () => {
    const lista = [
      { ...r({ inicio: "2026-11-02", entrega_real: "2026-11-16", entrega_prevista: "2026-11-16", status: "entregue" }), projeto_id: "a" },
      { ...r({ entrega_prevista: "2027-01-04" }), projeto_id: "a" },
      { ...r({ inicio: "2026-11-01", entrega_real: "2026-11-29", entrega_prevista: "2026-11-20", status: "entregue" }), projeto_id: "b" },
    ];
    const k = indicadoresPorProjeto(lista, [{ id: "a" }, { id: "b" }, { id: "c" }], "2026-12-20");
    expect(k.map((x) => x.projeto.id)).toEqual(["a", "b"]);
    expect(k[0].velocidadeMediaDias).toBe(14);
    expect(k[0].proxima?.entrega_prevista).toBe("2027-01-04");
    expect(k[1].pontualidade).toBe(0);
  });
  it("rótulo projeto + versão", () => {
    expect(rotuloRelease("Apex", "1.5")).toBe("Apex 1.5");
    expect(rotuloRelease("Apex", null)).toBe("Apex");
  });
});
