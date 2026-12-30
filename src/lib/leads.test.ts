import { describe, expect, it } from "vitest";
import {
  ehLink, emailsRepetidos, etapasPermitidas, exemploCodigoSite, gerarChave, indicadores, leadsParaCsv, linhasCsvParaDados, linkCurto,
  linkWhatsApp, rotuloCampo, textoCampo,
  type LeadBase,
} from "./leads";

const lead = (etapa: LeadBase["etapa"], criado_em: string, email: string | null = null): LeadBase => ({
  etapa, criado_em, email, telefone: null, convertido_em: null,
});

describe("etapas", () => {
  it("convertido não sai do lugar; conversão não é manual", () => {
    expect(etapasPermitidas("convertido")).toEqual([]);
    expect(etapasPermitidas("aguardando")).toEqual(["contactado", "avaliacao", "recusado"]);
    expect(etapasPermitidas("recusado")).not.toContain("convertido");
  });
  it("admin tira o lead de convertido, mas nunca converte sem o botão", () => {
    expect(etapasPermitidas("convertido", true)).toEqual(["aguardando", "contactado", "avaliacao", "recusado"]);
    expect(etapasPermitidas("aguardando", true)).not.toContain("convertido");
  });
});

describe("indicadores", () => {
  it("conta mês atual, anterior, aguardando e conversão", () => {
    const agora = new Date(2026, 11, 20);
    const k = indicadores([
      lead("aguardando", "2026-12-01T10:00:00Z"),
      lead("convertido", "2026-12-05T10:00:00Z"),
      lead("recusado", "2026-11-10T10:00:00Z"),
      lead("contactado", "2026-11-11T10:00:00Z"),
    ], agora);
    expect(k).toEqual({
      total: 4, noMes: 2, variacaoMes: 0, aguardando: 1, convertidos: 1, taxaConversao: 25, taxaSobreFechados: 50,
    });
  });
  it("sem mês anterior não calcula variação", () => {
    expect(indicadores([lead("aguardando", "2026-12-01T10:00:00Z")], new Date(2026, 11, 20)).variacaoMes).toBeNull();
  });
});

describe("utilitários", () => {
  it("acha e-mails repetidos sem diferenciar maiúsculas", () => {
    expect([...emailsRepetidos([{ email: "A@x.com" }, { email: "a@x.com" }, { email: "b@x.com" }, { email: null }])]).toEqual(["a@x.com"]);
  });
  it("monta link de WhatsApp para números brasileiros", () => {
    expect(linkWhatsApp("(11) 98888-7777")).toBe("https://wa.me/5511988887777");
    expect(linkWhatsApp("+55 21 3333-4444")).toBe("https://wa.me/552133334444");
    expect(linkWhatsApp("123")).toBeNull();
    expect(linkWhatsApp(null)).toBeNull();
  });
  it("limpa linhas do CSV", () => {
    expect(linhasCsvParaDados([{ " Nome ": " Ana ", Email: "", x: null }, { a: "" }])).toEqual([{ Nome: "Ana" }]);
  });
  it("gera chave válida", () => {
    expect(gerarChave()).toMatch(/^[A-Za-z0-9]{48}$/);
  });
  it("exemplo de código traz endpoint e chave", () => {
    const c = exemploCodigoSite("https://x/functions/v1/lead-entrada", "abc");
    expect(c).toContain('fetch("https://x/functions/v1/lead-entrada"');
    expect(c).toContain('chave: "abc"');
  });
});

describe("leadsParaCsv", () => {
  it("colunas fixas + extras, com proteção contra fórmula", () => {
    const csv = leadsParaCsv([
      { numero: 7, criado_em: "2026-12-20T15:00:00Z", origem: "Waitlist", etapa: "contactado", nome: "Ana", email: "ana@x.com",
        telefone: "=1", responsavel: null, dados: { "valor-aporte": "ate-50k" } },
    ]);
    const l = csv.slice(1).trim().split("\r\n");
    expect(l[0]).toBe("Nº;Data;Origem;Etapa;Nome;E-mail;Telefone;Responsável;valor-aporte");
    expect(l[1]).toBe("7;20/12/2026, 12:00;Waitlist;Contactado;Ana;ana@x.com;'=1;;ate-50k");
  });
});


describe("exibição dos dados recebidos", () => {
  it("rótulos legíveis", () => {
    expect(rotuloCampo("consentimentoLGPD")).toBe("Consentimento LGPD");
    expect(rotuloCampo("consentimentoMarketing")).toBe("Consentimento marketing");
    expect(rotuloCampo("telefone_limpo")).toBe("Telefone limpo");
    expect(rotuloCampo("pagina")).toBe("Pagina");
    expect(rotuloCampo("utm_source")).toBe("UTM source");
  });
  it("valores legíveis", () => {
    expect(textoCampo(true)).toBe("Sim");
    expect(textoCampo("false")).toBe("Não");
    expect(textoCampo(["E-mail", "WhatsApp"])).toBe("E-mail, WhatsApp");
    expect(textoCampo({ a: 1 })).toBe('{"a":1}');
  });
  it("links", () => {
    const u = "https://assessores.risefinance.com.br/?fbclid=PAZXh0bgNhZW0BMABwZG9mAmFkaWQAAAZavwfopnNydGMGYXBwX2lkDzU2NzA2NzM0MzM1MjQyNwABp1WJM6";
    expect(ehLink(u)).toBe(true);
    expect(ehLink("Olá https://x.com")).toBe(false);
    expect(linkCurto(u)).toBe("assessores.risefinance.com.br?…");
  });
});
