import { describe, expect, it } from "vitest";
import {
  lerData, lerLinhas, lerStatus, mapearColunas, planejarImportacao, releasesParaCsv, separarVersao,
  type ReleaseExistente,
} from "./importarReleases";

describe("leitura", () => {
  it("reconhece colunas em português e inglês", () => {
    const m = mapearColunas(["Project", "Version", "Título", "Módulo", "Status", "Start date", "Due date", "Delivered at", "P0", "Descrição"]);
    expect(m).toEqual({
      projeto: "Project", versao: "Version", nome: "Título", modulo: "Módulo", status: "Status",
      inicio: "Start date", entrega_prevista: "Due date", entrega_real: "Delivered at", p0: "P0", descricao: "Descrição",
    });
  });
  it("datas BR, ISO e inválidas", () => {
    expect(lerData("23/12/2026")).toBe("2026-12-23");
    expect(lerData("2026-12-23T10:00:00Z")).toBe("2026-12-23");
    expect(lerData("23/12/26")).toBe("2026-12-23");
    expect(lerData("31/02/2026")).toBe("invalida");
    expect(lerData("")).toBeNull();
  });
  it("status em vários formatos", () => {
    expect(lerStatus("Done")).toBe("entregue");
    expect(lerStatus("Em andamento")).toBe("em_desenvolvimento");
    expect(lerStatus("backlog")).toBe("planejada");
    expect(lerStatus("On hold")).toBe("adiada");
    expect(lerStatus("xyz")).toBe("invalido");
  });
  it("separa número do nome", () => {
    expect(separarVersao("1.5 — Distribuição parte 2")).toEqual({ versao: "1.5", nome: "Distribuição parte 2" });
    expect(separarVersao("Release 3.21: Correções do pentest")).toEqual({ versao: "3.21", nome: "Correções do pentest" });
    expect(separarVersao("Kickoff")).toEqual({ versao: null, nome: "Kickoff" });
  });
});

describe("linhas", () => {
  const mapa = mapearColunas(["projeto", "release", "status", "entrega_prevista", "entrega_real", "inicio"]);
  it("corrige o que dá e recusa o que não dá", () => {
    const { validas, erros } = lerLinhas([
      { projeto: "Apex", release: "1.5 — Distribuição parte 2", status: "", entrega_prevista: "23/12/2026", entrega_real: "", inicio: "" },
      { projeto: "Apex", release: "1.4", status: "em andamento", entrega_prevista: "10/12/2026", entrega_real: "12/12/2026", inicio: "" },
      { projeto: "Cockpit V1", release: "1.1", status: "done", entrega_prevista: "22/12/2026", entrega_real: "", inicio: "30/12/2026" },
      { projeto: "", release: "9.9", status: "", entrega_prevista: "01/01/2027", entrega_real: "", inicio: "" },
      { projeto: "Apex", release: "2.0", status: "", entrega_prevista: "", entrega_real: "", inicio: "" },
      { projeto: "Apex", release: "2.1", status: "", entrega_prevista: "40/01/2027", entrega_real: "", inicio: "" },
    ], mapa);
    expect(validas.map((v) => [v.versao, v.nome, v.status, v.entrega_real, v.inicio])).toEqual([
      ["1.5", "Distribuição parte 2", "planejada", null, null],
      ["1.4", "Release 1.4", "entregue", "2026-12-12", null],
      ["1.1", "Release 1.1", "entregue", "2026-12-22", null],
    ]);
    expect(validas[1].avisos[0]).toMatch(/Entregue/);
    expect(validas[2].avisos).toHaveLength(2);
    expect(erros.map((e) => e.linha)).toEqual([5, 6, 7]);
  });
});

describe("plano", () => {
  const projetos = [{ id: "p1", nome: "Apex" }];
  const existente: ReleaseExistente = {
    id: "r1", projeto_id: "p1", versao: "1.5", nome: "Distribuição parte 2", modulo: null, status: "planejada",
    inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null,
  };
  const linha = (p: Partial<Parameters<typeof planejarImportacao>[0][number]>) => ({
    linha: 2, projeto: "apex", versao: "1.5", nome: "Distribuição parte 2", modulo: null, status: "planejada" as const,
    inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null, nomeGerado: false, avisos: [], ...p,
  });
  it("igual não mexe, mudou atualiza, nova insere, projeto novo é criado, repetida no arquivo é ignorada", () => {
    const plano = planejarImportacao([
      linha({}),
      linha({ linha: 3, versao: "1.6", nome: "Outra" }),
      linha({ linha: 4, projeto: "Pagamentos/rBRL", versao: "1.0" }),
      linha({ linha: 5, versao: "1.6", nome: "Outra repetida" }),
    ], projetos, [existente]);
    expect(plano.iguais).toBe(1);
    expect(plano.inserir.map((l) => l.linha)).toEqual([3, 4]);
    expect(plano.projetosNovos).toEqual(["Pagamentos/rBRL"]);
    expect(plano.repetidasNoArquivo).toEqual([5]);

    const mudou = planejarImportacao([linha({ status: "entregue", entrega_real: "2026-12-22" })], projetos, [existente]);
    expect(mudou.atualizar).toEqual([{ id: "r1", linha: expect.objectContaining({ status: "entregue" }) }]);
  });
  it("exporta no formato do modelo", () => {
    const csv = releasesParaCsv([{ projeto: "Apex", versao: "1.5", nome: "A; B", modulo: null, status: "planejada",
      inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: true, descricao: null }]);
    expect(csv).toContain("projeto;versao;nome");
    expect(csv).toContain('Apex;1.5;"A; B";;planejada;;2026-12-23;;sim;');
  });
});

describe("colunas ausentes não apagam nada", () => {
  it("sem coluna de descrição/módulo e com nome gerado, nada muda", () => {
    const existente: ReleaseExistente = {
      id: "r1", projeto_id: "p1", versao: "1.5", nome: "Distribuição parte 2", modulo: "App", status: "planejada",
      inicio: "2026-12-09", entrega_prevista: "2026-12-23", entrega_real: null, p0: true, descricao: "Escopo",
    };
    const plano = planejarImportacao([{
      linha: 2, projeto: "Apex", versao: "1.5", nome: "Release 1.5", nomeGerado: true, modulo: null, status: "planejada",
      inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null, avisos: [],
    }], [{ id: "p1", nome: "Apex" }], [existente], { projeto: "projeto", versao: "versao", entrega_prevista: "due" });
    expect(plano.iguais).toBe(1);
    expect(plano.atualizar).toHaveLength(0);
  });
});
