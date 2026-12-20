import { describe, expect, it } from "vitest";
import { descreverAtividade } from "./descreverAtividade";

const a = (tipo: string, metadata: Record<string, unknown> = {}, descricao = "") => ({ tipo, descricao, metadata });

describe("descreverAtividade", () => {
  it("descreve mudança de status com rótulos legíveis", () => {
    expect(descreverAtividade(a("status", { de: "planejamento", para: "em-andamento" })))
      .toBe("mudou o status de Planejamento para Em andamento");
  });

  it("descreve atribuição, troca e remoção de responsável", () => {
    expect(descreverAtividade(a("responsavel", { de: null, para: "Fabio" }))).toBe("atribuiu a Fabio");
    expect(descreverAtividade(a("responsavel", { de: "Ana", para: "Fabio" }))).toBe("trocou o responsável de Ana para Fabio");
    expect(descreverAtividade(a("responsavel", { de: "Ana", para: null }))).toBe("removeu o responsável (Ana)");
  });

  it("formata datas de prazo", () => {
    expect(descreverAtividade(a("prazo", { de: "2026-12-01", para: null })))
      .toBe("mudou o prazo de 01/12/2026 para sem prazo");
  });

  it("inclui o título da subtarefa", () => {
    expect(descreverAtividade(a("subtarefa", { titulo: "Revisar" }, "concluiu uma subtarefa")))
      .toBe('concluiu uma subtarefa: "Revisar"');
  });

  it("usa a descrição para tipos desconhecidos", () => {
    expect(descreverAtividade(a("outro", {}, "fez algo"))).toBe("fez algo");
  });

  it("lixeira: exclusão e restauração", () => {
    expect(descreverAtividade({ tipo: "exclusao", descricao: "", metadata: null })).toBe("mandou a tarefa para a lixeira");
    expect(descreverAtividade({ tipo: "restauracao", descricao: "", metadata: null })).toBe("restaurou a tarefa da lixeira");
  });
});
