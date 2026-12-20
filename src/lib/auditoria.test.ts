import { describe, expect, it } from "vitest";
import { auditoriaParaCsv, descreverAlteracoes, rotuloCampo, valorLegivel } from "./auditoria";

const pessoa = (id: string) => (id === "11111111-1111-1111-1111-111111111111" ? "Ana" : undefined);

describe("valorLegivel", () => {
  it("traduz valores comuns", () => {
    expect(valorLegivel(null, pessoa)).toBe("vazio");
    expect(valorLegivel(true, pessoa)).toBe("sim");
    expect(valorLegivel("2026-12-31", pessoa)).toBe("31/12/2026");
    expect(valorLegivel("11111111-1111-1111-1111-111111111111", pessoa)).toBe("Ana");
    expect(valorLegivel("22222222-2222-2222-2222-222222222222", pessoa)).toBe("registro");
    expect(valorLegivel(["a", "b"], pessoa)).toBe("a, b");
    expect(valorLegivel([{ id: 1 }], pessoa)).toBe("1 itens");
    expect(valorLegivel("x".repeat(100), pessoa)).toHaveLength(81);
  });
});

describe("descreverAlteracoes", () => {
  it("lista de → para com nomes de campo", () => {
    expect(
      descreverAlteracoes("alterou", {
        status: { de: "planejamento", para: "em-andamento" },
        responsavel_id: { de: null, para: "11111111-1111-1111-1111-111111111111" },
      }, pessoa),
    ).toEqual([
      { campo: "Situação", de: "planejamento", para: "em-andamento" },
      { campo: "Responsável", de: "vazio", para: "Ana" },
    ]);
  });
  it("criação e exclusão não listam campos", () => {
    expect(descreverAlteracoes("criou", null, pessoa)).toEqual([]);
    expect(descreverAlteracoes("excluiu", { titulo: "x" }, pessoa)).toEqual([]);
  });
  it("campo desconhecido vira texto", () => {
    expect(rotuloCampo("fee_parceiro")).toBe("fee parceiro");
  });
});

describe("auditoriaParaCsv", () => {
  it("gera CSV com BOM e mudanças juntas", () => {
    const csv = auditoriaParaCsv([
      {
        criado_em: "2026-12-20T15:00:00Z", acao: "alterou", tabela: "tarefas", resumo: "Briefing", usuario: "Ana",
        departamento: "Marketing", mudancas: [{ campo: "Situação", de: "a", para: "b" }],
      },
      { criado_em: "2026-12-20T15:01:00Z", acao: "lixeira", tabela: "okrs", resumo: "=X", usuario: null, departamento: null, mudancas: [] },
    ]);
    const l = csv.slice(1).trim().split("\r\n");
    expect(l[0]).toBe("Data;Pessoa;Ação;Tipo;Item;Área;Mudanças");
    expect(l[1]).toBe("20/12/2026, 12:00:00;Ana;Alterou;Tarefa;Briefing;Marketing;Situação: a → b");
    expect(l[2]).toBe("20/12/2026, 12:01:00;Sistema;Mandou para a lixeira;OKR;'=X;;");
  });
});
