import { describe, expect, it } from "vitest";
import { montarMigalhas } from "./migalhas";

describe("montarMigalhas", () => {
  it("início e seções", () => {
    expect(montarMigalhas("/")).toEqual([{ label: "Início" }]);
    expect(montarMigalhas("/tarefas")).toEqual([{ label: "Tarefas" }]);
    expect(montarMigalhas("/hub/")).toEqual([{ label: "Hub de links" }]);
  });

  it("subpáginas fixas", () => {
    expect(montarMigalhas("/tarefas/kanban")).toEqual([
      { label: "Tarefas", to: "/tarefas" },
      { label: "Kanban" },
    ]);
  });

  it("item aberto usa o título informado pela página", () => {
    expect(montarMigalhas("/okrs/abc", "Crescer receita")).toEqual([
      { label: "OKRs", to: "/okrs" },
      { label: "Crescer receita" },
    ]);
    expect(montarMigalhas("/tarefas/abc", null)[1]).toEqual({ label: "Detalhes" });
  });

  it("edição aponta de volta para o item", () => {
    expect(montarMigalhas("/tarefas/abc/editar", "Briefing")).toEqual([
      { label: "Tarefas", to: "/tarefas" },
      { label: "Briefing", to: "/tarefas/abc" },
      { label: "Editar" },
    ]);
  });

  it("solicitações usa o número e título informados", () => {
    expect(montarMigalhas("/solicitacoes/abc", "#12 · Acesso ao ERP")).toEqual([
      { label: "Solicitações", to: "/solicitacoes" },
      { label: "#12 · Acesso ao ERP" },
    ]);
  });

  it("formulários: novo e edição", () => {
    expect(montarMigalhas("/formularios/novo")).toEqual([{ label: "Formulários", to: "/formularios" }, { label: "Novo formulário" }]);
    expect(montarMigalhas("/formularios/x/editar", "Cadastro")).toEqual([
      { label: "Formulários", to: "/formularios" },
      { label: "Cadastro", to: "/formularios/x" },
      { label: "Editar" },
    ]);
  });

  it("seções com outra raiz e rota desconhecida", () => {
    expect(montarMigalhas("/workspace/x", "Marketing")[0]).toEqual({ label: "Departamentos", to: "/departamentos" });
    expect(montarMigalhas("/relatorio/x")[0]).toEqual({ label: "Relatórios", to: "/relatorios" });
    expect(montarMigalhas("/nada")).toEqual([{ label: "Página não encontrada" }]);
  });
});
