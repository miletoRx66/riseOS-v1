import { describe, expect, it } from "vitest";
import {
  calcularIndicadores,
  concluidasPorMes,
  diasDeAtraso,
  estaAtrasada,
  hojeISO,
  type TarefaParaIndicador,
} from "./indicadoresTarefas";

const HOJE = "2026-12-15";
const t = (o: Partial<TarefaParaIndicador>): TarefaParaIndicador => ({
  status: "em-andamento",
  prazo: null,
  responsavel_id: "u1",
  ...o,
});

describe("estaAtrasada", () => {
  it("considera atrasada só a tarefa aberta com prazo antes de hoje", () => {
    expect(estaAtrasada(t({ prazo: "2026-12-14" }), HOJE)).toBe(true);
    expect(estaAtrasada(t({ prazo: "2026-12-15" }), HOJE)).toBe(false);
    expect(estaAtrasada(t({ prazo: null }), HOJE)).toBe(false);
    expect(estaAtrasada(t({ prazo: "2026-01-01", status: "concluido" }), HOJE)).toBe(false);
  });

  it("conta os dias de atraso", () => {
    expect(diasDeAtraso(t({ prazo: "2026-12-05" }), HOJE)).toBe(10);
    expect(diasDeAtraso(t({ prazo: "2026-12-20" }), HOJE)).toBe(0);
  });
});

describe("calcularIndicadores", () => {
  it("calcula os indicadores a partir das tarefas", () => {
    const r = calcularIndicadores(
      [
        t({ status: "concluido", prazo: "2026-01-01" }),
        t({ status: "concluido" }),
        t({ prazo: "2026-12-01" }),
        t({ prazo: "2026-12-31", responsavel_id: null }),
        t({ status: "planejamento", prazo: "2026-11-01", responsavel_id: null }),
      ],
      HOJE,
    );
    expect(r).toEqual({
      total: 5,
      concluidas: 2,
      abertas: 3,
      emAndamento: 2,
      planejamento: 1,
      atrasadas: 2,
      semResponsavel: 2,
      taxaConclusao: 40,
      emDia: 33,
    });
  });

  it("não divide por zero sem tarefas", () => {
    const r = calcularIndicadores([], HOJE);
    expect(r.taxaConclusao).toBe(0);
    expect(r.emDia).toBe(100);
  });
});

describe("concluidasPorMes", () => {
  it("agrupa as conclusões dos últimos meses e marca o mês atual", () => {
    const agora = new Date(2026, 11, 15);
    const r = concluidasPorMes(
      [
        t({ status: "concluido", concluido_em: "2026-12-02T10:00:00Z" }),
        t({ status: "concluido", concluido_em: "2026-11-20T10:00:00Z" }),
        t({ status: "concluido", concluido_em: null, atualizado_em: "2026-11-03T10:00:00Z" }),
        t({ status: "concluido", concluido_em: "2025-01-01T10:00:00Z" }),
        t({ status: "em-andamento", atualizado_em: "2026-12-01T10:00:00Z" }),
      ],
      6,
      agora,
    );
    expect(r.map((p) => p.mes)).toEqual(["Jul", "Ago", "Set", "Out", "Nov", "Dez"]);
    expect(r.map((p) => p.valor)).toEqual([0, 0, 0, 0, 2, 1]);
    expect(r.at(-1)?.atual).toBe(true);
  });

  it("atravessa a virada do ano", () => {
    const r = concluidasPorMes([], 3, new Date(2027, 0, 10));
    expect(r.map((p) => p.chave)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});

describe("hojeISO", () => {
  it("usa a data local", () => {
    expect(hojeISO(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});
