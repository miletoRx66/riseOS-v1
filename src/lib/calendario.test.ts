import { describe, it, expect } from "vitest";
import { gradeDoMes } from "./calendario";

describe("gradeDoMes", () => {
  it("dezembro de 2026 começa numa terça e fecha semanas completas", () => {
    const g = gradeDoMes(2026, 11);
    expect(g.length % 7).toBe(0);
    expect(g[0]).toEqual({ iso: "2026-11-29", dia: 29, doMes: false });
    expect(g.find((d) => d.doMes)?.iso).toBe("2026-12-01");
    expect(g.filter((d) => d.doMes)).toHaveLength(31);
  });
  it("fevereiro que começa no domingo não tem dias de fora no início", () => {
    const g = gradeDoMes(2026, 1); // 1/2/2026 é domingo
    expect(g[0].iso).toBe("2026-02-01");
    expect(g).toHaveLength(28);
  });
});
