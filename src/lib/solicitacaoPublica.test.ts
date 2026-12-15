import { describe, expect, it } from "vitest";
import { gerarCodigoLink, urlDoLink, validarArquivo, validarSolicitacao } from "./solicitacaoPublica";

const ok = { nome: "Ana Souza", email: "ana@empresa.com", titulo: "Erro ao gerar boleto", descricao: "Ao clicar em gerar aparece tela branca." };

describe("validarSolicitacao", () => {
  it("aceita uma solicitação completa", () => {
    expect(validarSolicitacao(ok)).toEqual({});
  });

  it("aponta cada campo inválido", () => {
    const e = validarSolicitacao({ nome: "A", email: "ana@", titulo: "x", descricao: "curto" });
    expect(Object.keys(e).sort()).toEqual(["descricao", "email", "nome", "titulo"]);
  });

  it("limita o tamanho do título e da descrição", () => {
    expect(validarSolicitacao({ ...ok, titulo: "a".repeat(201) })).toHaveProperty("titulo");
    expect(validarSolicitacao({ ...ok, descricao: "a".repeat(5001) })).toHaveProperty("descricao");
  });
});

describe("validarArquivo", () => {
  it("aceita imagens e PDF até 5 MB", () => {
    expect(validarArquivo({ name: "print.png", type: "image/png", size: 1000 })).toBeNull();
    expect(validarArquivo({ name: "doc.pdf", type: "application/pdf", size: 5 * 1024 * 1024 })).toBeNull();
  });

  it("recusa outros tipos e arquivos grandes", () => {
    expect(validarArquivo({ name: "a.exe", type: "application/x-msdownload", size: 10 })).toMatch(/PNG/);
    expect(validarArquivo({ name: "grande.jpg", type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
  });
});

describe("gerarCodigoLink", () => {
  it("gera 24 caracteres seguros para URL e diferentes a cada chamada", () => {
    const a = gerarCodigoLink();
    const b = gerarCodigoLink();
    expect(a).toMatch(/^[A-Za-z0-9]{24}$/);
    expect(a).not.toBe(b);
  });

  it("descarta bytes que causariam viés", () => {
    // Só 255 (descartado) e 0 (vira "A")
    const fonte = () => Uint8Array.from({ length: 32 }, (_, i) => (i % 2 ? 0 : 255));
    expect(gerarCodigoLink(fonte)).toBe("A".repeat(24));
  });
});

describe("urlDoLink", () => {
  it("monta o endereço público", () => {
    expect(urlDoLink("abc", "https://rise-os-v1.vercel.app")).toBe("https://rise-os-v1.vercel.app/solicitacao/abc");
  });
});
