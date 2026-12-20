import { describe, expect, it } from "vitest";
import { ausenteEm, diasAusencia, indicadoresRH, tempoDeCasa, type ColabBase } from "./rh";

const hoje = "2026-12-20";
const c = (p: Partial<ColabBase>): ColabBase => ({ situacao: "ativo", regime: "clt", departamento_id: "produto", admissao: null, desligamento: null, ...p });

describe("rh", () => {
  it("dias de ausência contam início e fim", () => {
    expect(diasAusencia("2026-12-21", "2026-12-21")).toBe(1);
    expect(diasAusencia("2026-12-21", "2027-01-04")).toBe(15);
  });
  it("só aprovada conta como ausente", () => {
    expect(ausenteEm({ inicio: "2026-12-18", fim: "2026-12-22", status: "aprovada" }, hoje)).toBe(true);
    expect(ausenteEm({ inicio: "2026-12-18", fim: "2026-12-22", status: "pendente" }, hoje)).toBe(false);
    expect(ausenteEm({ inicio: "2026-12-21", fim: "2026-12-22", status: "aprovada" }, hoje)).toBe(false);
  });
  it("tempo de casa", () => {
    expect(tempoDeCasa("2024-09-10", hoje)).toBe("2 anos e 3 meses");
    expect(tempoDeCasa("2026-07-20", hoje)).toBe("5 meses");
    expect(tempoDeCasa("2025-12-20", hoje)).toBe("1 ano");
    expect(tempoDeCasa("2026-12-10", hoje)).toBe("menos de 1 mês");
    expect(tempoDeCasa(null, hoje)).toBeNull();
  });
  it("indicadores", () => {
    const k = indicadoresRH(
      [
        c({ admissao: "2026-11-01" }),
        c({ regime: "pj", departamento_id: "mkt", situacao: "afastado" }),
        c({ situacao: "desligado", desligamento: "2026-06-01" }),
        c({ situacao: "desligado", desligamento: "2025-06-01" }),
      ],
      [
        { inicio: "2026-12-19", fim: "2026-12-21", status: "aprovada" },
        { inicio: "2027-01-05", fim: "2027-01-10", status: "aprovada" },
        { inicio: "2027-01-05", fim: "2027-01-10", status: "pendente" },
      ],
      hoje,
    );
    expect(k).toMatchObject({ ativos: 2, afastados: 1, admissoes90: 1, desligamentos12m: 1, ausentesHoje: 1, pendentes: 1, proximas30: 1 });
    expect(Object.fromEntries(k.porRegime)).toEqual({ clt: 1, pj: 1 });
    expect(Object.fromEntries(k.porArea)).toEqual({ produto: 1, mkt: 1 });
  });
});
