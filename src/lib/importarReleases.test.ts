import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import {
  lerData, lerLinhas, lerStatus, mapearColunas, planejarImportacao, releasesParaCsv, separarVersao, textoDescricao,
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
      ["1.4", "Release 1.4", "em_desenvolvimento", null, null],
      ["1.1", "Release 1.1", "entregue", "2026-12-22", null],
    ]);
    expect(validas[1].avisos).toHaveLength(0); // status informado manda; data real ignorada
    expect(validas[2].avisos).toHaveLength(2);
    expect(erros.map((e) => e.linha)).toEqual([5, 6, 7]);
  });
});

describe("plano", () => {
  const projetos = [{ id: "p1", nome: "Apex" }];
  const existente: ReleaseExistente = {
    id: "r1", projeto_id: "p1", versao: "1.5", nome: "Distribuição parte 2", modulo: null, status: "planejada",
    inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null, id_externo: null,
  };
  const linha = (p: Partial<Parameters<typeof planejarImportacao>[0][number]>) => ({
    linha: 2, projeto: "apex", versao: "1.5", nome: "Distribuição parte 2", modulo: null, status: "planejada" as const,
    inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null, id_externo: null, previstaInferida: false, nomeGerado: false, avisos: [], ...p,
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
      inicio: "2026-12-09", entrega_prevista: "2026-12-23", entrega_real: null, p0: true, descricao: "Escopo", id_externo: null,
    };
    const plano = planejarImportacao([{
      linha: 2, projeto: "Apex", versao: "1.5", nome: "Release 1.5", nomeGerado: true, modulo: null, status: "planejada",
      inicio: null, entrega_prevista: "2026-12-23", entrega_real: null, p0: false, descricao: null, id_externo: null, previstaInferida: false, avisos: [],
    }], [{ id: "p1", nome: "Apex" }], [existente], { projeto: "projeto", versao: "versao", entrega_prevista: "due" });
    expect(plano.iguais).toBe(1);
    expect(plano.atualizar).toHaveLength(0);
  });
});

describe("export do Hous3 Track", () => {
  // Mesmo formato do arquivo exportado (conteúdo fictício)
  const csv = [
    "Projeto;Versão;Release;Status;Início;Entrega (ET);Entrega (backlog);Atrasada;Features;Descrição;Status da ET;ID da release",
    "Rise Private;2.0.0;Release 2.0 — Operações Essenciais;Concluída;06/04/2026;17/04/2026;20/04/2026;Não;3;;manager_approved;release_aaa",
    "Rise Private;2.6.1;Limite de depósito;Concluída;08/06/2026;12/06/2026;12/06/2026;Não;4;\"{\"\"type\"\":\"\"doc\"\",\"\"content\"\":[{\"\"type\"\":\"\"paragraph\"\",\"\"content\"\":[{\"\"type\"\":\"\"text\"\",\"\"text\"\":\"\"Ver limites.\"\"}]},{\"\"type\"\":\"\"bulletList\"\",\"\"content\"\":[{\"\"type\"\":\"\"listItem\"\",\"\"content\"\":[{\"\"type\"\":\"\"paragraph\"\",\"\"content\"\":[{\"\"type\"\":\"\"text\"\",\"\"text\"\":\"\"Pedir aumento\"\"}]}]}]}]}\";manager_approved;release_bbb",
    "Rise Private;2.72.0;Release 2.72 — Classes e Subclasses;Cancelada;08/09/2026;30/10/2026;30/10/2026;Não;3;Texto;manager_approved;release_ccc",
    "Rise Private;2.78.0+ext;Release 2.78 — Bridge (extensão);Concluída;16/09/2026;28/09/2026;28/09/2026;Não;1;Ext;manager_approved;release_ddd",
    "Rise Private;2.78.0;Release 2.78 — Bridge;Concluída;12/09/2026;15/09/2026;15/09/2026;Não;1;Base;manager_approved;release_eee",
    "Rise Private;3.21.0;Release 3.21 — Correções;Pronta para QA;30/11/2026;11/12/2026;11/12/2026;Sim;1;;manager_approved;release_fff",
    "Apex: Duplicata escritural;1.1.0;Cadastro e liberação;Planejada;22/12/2026;04/01/2027;04/01/2027;Não;2;Etapa 1;manager_approved;release_ggg",
    "Rise Private;2.36.0;Release 2.36 — Pagamento;Concluída;15/08/2026;28/08/2026;11/08/2026;Não;4;;manager_approved;release_hhh",
    "Rise Private;3.4.0;Webhooks;Concluída;10/10/2026;;;Não;1;Sem datas;manager_approved;release_iii",
  ].join("\n");
  const r = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: "greedy" });
  const mapa = mapearColunas(r.meta.fields ?? []);
  const { validas, erros } = lerLinhas(r.data, mapa);
  const por = (v: string) => validas.find((x) => x.versao === v)!;

  it("reconhece as colunas do Track", () => {
    expect(mapa).toMatchObject({
      projeto: "Projeto", versao: "Versão", nome: "Release", status: "Status", inicio: "Início",
      entrega_prevista: "Entrega (ET)", entrega_real: "Entrega (backlog)", descricao: "Descrição", id_externo: "ID da release",
    });
  });
  it("tira o prefixo \"Release X —\" e mantém versões como 2.78.0+ext", () => {
    expect(por("2.0.0").nome).toBe("Operações Essenciais");
    expect(por("2.78.0+ext").nome).toBe("Bridge (extensão)");
    expect(por("2.78.0").nome).toBe("Bridge");
    expect(por("2.6.1").nome).toBe("Limite de depósito");
  });
  it("status, datas e ID", () => {
    expect(por("2.0.0")).toMatchObject({ status: "entregue", entrega_prevista: "2026-04-17", entrega_real: "2026-04-20", id_externo: "release_aaa" });
    expect(por("2.72.0").status).toBe("cancelada");
    expect(por("3.21.0")).toMatchObject({ status: "em_desenvolvimento", entrega_real: null });
    expect(por("1.1.0")).toMatchObject({ status: "planejada", entrega_real: null });
    // entrega no backlog antes do início: mantém a entrega e tira o início
    expect(por("2.36.0")).toMatchObject({ inicio: null, entrega_real: "2026-08-11" });
  });
  it("descrição em JSON do editor vira texto", () => {
    expect(por("2.6.1").descricao).toBe("Ver limites.\n• Pedir aumento");
    expect(textoDescricao("texto normal")).toBe("texto normal");
  });
  it("concluída sem nenhuma data fica de fora", () => {
    expect(erros).toEqual([{ linha: 10, motivo: "Entregue sem nenhuma data de entrega" }]);
  });
  it("reimportação reconhece pelo ID do Track, mesmo se o número mudar", () => {
    const existente: ReleaseExistente = {
      id: "r1", projeto_id: "p1", versao: "2.0", nome: "Operações Essenciais", modulo: null, status: "em_desenvolvimento",
      inicio: "2026-04-06", entrega_prevista: "2026-04-17", entrega_real: null, p0: false, descricao: null, id_externo: "release_aaa",
    };
    const plano = planejarImportacao([por("2.0.0")], [{ id: "p1", nome: "Rise Private" }], [existente], mapa);
    expect(plano.inserir).toHaveLength(0);
    expect(plano.atualizar[0].id).toBe("r1");
  });
});

describe("export enxuto do Track (uma só data de entrega)", () => {
  const csv = [
    "Projeto;Versão;Release;Status;Entrega;Descrição",
    "Rise Private;2.1.0;RELEASE 2.1 — Emergencial;Concluída;01/05/2026;",
    "Rise Private;2.6.1;Limite;Concluída;12/06/2026;\"{\"\"type\"\":\"\"doc\"\",\"\"content\"\":[{\"\"type\"\":\"\"paragraph\"\",\"\"content\"\":[{\"\"type\"\":\"\"text\"\",\"\"text\"\":\"\"Ver limites.\"\"}]}]}\"",
    "Rise Private;2.72.0;Release 2.72 — Classes;Cancelada;30/10/2026;Texto",
    "Rise Private;3.21.0;Release 3.21 — Correções;Pronta para QA;11/12/2026;",
    "Rise Private;3.4.0;Webhooks;Concluída;;Sem data",
    "Rise Private;3.8.0;Release 3.8 — News;Cancelada;;Sem data",
  ].join("\n");
  const r = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: "greedy" });
  const mapa = mapearColunas(r.meta.fields ?? []);
  const { validas, erros } = lerLinhas(r.data, mapa);
  const por = (v: string) => validas.find((x) => x.versao === v)!;

  it("lê as colunas e não gera aviso por linha", () => {
    expect(mapa).toEqual({ projeto: "Projeto", versao: "Versão", nome: "Release", status: "Status", entrega_prevista: "Entrega", descricao: "Descrição" });
    expect(validas.flatMap((v) => v.avisos)).toEqual([]);
    expect(por("2.1.0")).toMatchObject({ nome: "Emergencial", status: "entregue", entrega_prevista: "2026-05-01", entrega_real: "2026-05-01", previstaInferida: true });
    expect(por("2.6.1").descricao).toBe("Ver limites.");
    expect(por("2.72.0")).toMatchObject({ status: "cancelada", entrega_real: null, previstaInferida: false });
    expect(por("3.21.0")).toMatchObject({ status: "em_desenvolvimento", entrega_prevista: "2026-12-11", entrega_real: null });
    expect(erros.map((e) => e.linha)).toEqual([6, 7]);
  });
  it("não sobrescreve prevista nem início vindos do export completo", () => {
    const existente: ReleaseExistente = {
      id: "r1", projeto_id: "p1", versao: "2.1.0", nome: "Emergencial", modulo: null, status: "entregue",
      inicio: "2026-04-20", entrega_prevista: "2026-04-28", entrega_real: "2026-05-01", p0: false, descricao: null, id_externo: "release_x",
    };
    const plano = planejarImportacao([por("2.1.0")], [{ id: "p1", nome: "Rise Private" }], [existente], mapa);
    expect(plano.iguais).toBe(1);
    expect(plano.atualizar).toHaveLength(0);
  });
});
