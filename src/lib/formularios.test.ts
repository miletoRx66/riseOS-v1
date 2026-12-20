import { describe, expect, it } from "vitest";
import {
  formatarResposta, nomeArquivoCsv, normalizarCampos, novoCampo, novoIdCampo, respostasParaCsv, validarCampos, validarRespostas,
  type Campo,
} from "./formularios";

const campos: Campo[] = [
  { id: "c1", tipo: "texto_curto", rotulo: "Empresa", obrigatorio: true },
  { id: "c2", tipo: "numero", rotulo: "Funcionários", obrigatorio: false },
  { id: "c3", tipo: "escolha", rotulo: "Plano", obrigatorio: true, opcoes: ["Básico", "Pro"] },
  { id: "c4", tipo: "multipla", rotulo: "Interesses", obrigatorio: false, opcoes: ["A", "B", "C"] },
  { id: "c5", tipo: "sim_nao", rotulo: "Já é cliente?", obrigatorio: true },
  { id: "c6", tipo: "data", rotulo: "Início", obrigatorio: false },
  { id: "c7", tipo: "email", rotulo: "Contato", obrigatorio: false },
];

describe("campos", () => {
  it("gera ids únicos", () => {
    expect(novoIdCampo([])).toBe("c1");
    expect(novoIdCampo(["c1", "c3"])).toBe("c4");
    expect(novoIdCampo(["c2", "c3"])).toBe("c4");
    expect(novoCampo("escolha", ["c1"]).opcoes).toEqual(["Opção 1", "Opção 2"]);
    expect(novoCampo("texto_curto", []).opcoes).toBeUndefined();
  });

  it("normaliza: tira espaços, opções vazias e opções em tipo sem opções", () => {
    const n = normalizarCampos([
      { id: "c1", tipo: "escolha", rotulo: " Plano ", obrigatorio: true, opcoes: [" A ", "", "B"], ajuda: " " },
      { id: "c2", tipo: "texto_curto", rotulo: "X", obrigatorio: false, opcoes: ["sobra"] },
    ]);
    expect(n).toEqual([
      { id: "c1", tipo: "escolha", rotulo: "Plano", obrigatorio: true, opcoes: ["A", "B"] },
      { id: "c2", tipo: "texto_curto", rotulo: "X", obrigatorio: false },
    ]);
  });

  it("valida a estrutura", () => {
    expect(validarCampos(campos)).toBeNull();
    expect(validarCampos([{ id: "c1", tipo: "texto_curto", rotulo: " ", obrigatorio: false }])).toMatch(/texto da pergunta/);
    expect(validarCampos([{ id: "c1", tipo: "escolha", rotulo: "P", obrigatorio: false, opcoes: ["A", "A"] }])).toMatch(/repetidas/);
    expect(validarCampos([{ id: "c1", tipo: "escolha", rotulo: "P", obrigatorio: false, opcoes: [] }])).toMatch(/1 a 30/);
    expect(validarCampos([
      { id: "c1", tipo: "texto_curto", rotulo: "A", obrigatorio: false },
      { id: "c1", tipo: "texto_curto", rotulo: "B", obrigatorio: false },
    ])).toMatch(/identificador/);
  });
});

describe("validarRespostas", () => {
  it("aceita respostas válidas", () => {
    expect(validarRespostas(campos, {
      c1: "Rise", c2: "12,5", c3: "Pro", c4: ["A", "C"], c5: false, c6: "2026-12-31", c7: "a@b.co",
    })).toEqual({});
  });
  it("aponta obrigatórias e valores inválidos", () => {
    const e = validarRespostas(campos, { c1: " ", c2: "doze", c3: "Gold", c4: ["Z"], c6: "31/12/2026", c7: "x" });
    expect(e).toEqual({
      c1: "Obrigatória", c2: "Número inválido", c3: "Escolha uma opção", c4: "Opção inválida",
      c5: "Obrigatória", c6: "Data inválida", c7: "E-mail inválido",
    });
  });
  it("sim/não falso conta como respondido", () => {
    expect(validarRespostas([campos[4]], { c5: false })).toEqual({});
  });
});

describe("formatarResposta", () => {
  it("formata por tipo", () => {
    expect(formatarResposta(campos[4], true)).toBe("Sim");
    expect(formatarResposta(campos[4], false)).toBe("Não");
    expect(formatarResposta(campos[3], ["A", "B"])).toBe("A, B");
    expect(formatarResposta(campos[5], "2026-12-31")).toBe("31/12/2026");
    expect(formatarResposta(campos[1], 12.5)).toBe("12,5");
    expect(formatarResposta(campos[0], undefined)).toBe("");
  });
});

describe("respostasParaCsv", () => {
  it("gera CSV com BOM, ';', aspas e proteção contra fórmulas", () => {
    const csv = respostasParaCsv(campos.slice(0, 3), [
      { criado_em: "2026-12-20T15:30:00Z", origem: "publico", nome: "Ana", email: "ana@x.com",
        respostas: { c1: 'Rise; "Finance"', c2: 10, c3: "Pro" } },
      { criado_em: "2026-12-20T16:00:00Z", origem: "interno", nome: "Bia", email: null,
        respostas: { c1: "=HYPERLINK(1)" } },
    ]);
    expect(csv.startsWith("﻿Data;Origem;Nome;E-mail;Empresa;Funcionários;Plano\r\n")).toBe(true);
    const linhas = csv.slice(1).trim().split("\r\n");
    expect(linhas[1]).toBe('20/12/2026, 12:30;Link público;Ana;ana@x.com;"Rise; ""Finance""";10;Pro');
    expect(linhas[2]).toBe("20/12/2026, 13:00;RiseOS;Bia;;'=HYPERLINK(1);;");
  });

  it("nome do arquivo sem acentos", () => {
    expect(nomeArquivoCsv("Pesquisa de Satisfação 2026!", "2026-12-20")).toBe("pesquisa-de-satisfacao-2026-respostas-2026-12-20.csv");
  });
});
