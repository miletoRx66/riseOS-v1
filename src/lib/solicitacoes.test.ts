import { describe, expect, it } from "vitest";
import {
  descreverEvento, filtrarPorAba, podeEditarTexto, proximasSituacoes, solicitacaoAtrasada, validarSolicitacao,
} from "./solicitacoes";

const atende = { atende: true, solicitante: false };
const pediu = { atende: false, solicitante: true };
const outro = { atende: false, solicitante: false };

describe("proximasSituacoes", () => {
  it("quem atende pode mover entre todas as situações em aberto", () => {
    expect(proximasSituacoes("aberta", atende)).toEqual(["em_andamento", "aguardando", "concluida", "recusada", "cancelada"]);
  });
  it("quem atende reabre concluída/recusada, mas não cancelada", () => {
    expect(proximasSituacoes("concluida", atende)).toEqual(["em_andamento"]);
    expect(proximasSituacoes("cancelada", atende)).toEqual([]);
  });
  it("quem pediu só cancela enquanto está em aberto", () => {
    expect(proximasSituacoes("em_andamento", pediu)).toEqual(["cancelada"]);
    expect(proximasSituacoes("concluida", pediu)).toEqual([]);
    expect(proximasSituacoes("aberta", outro)).toEqual([]);
  });
});

describe("podeEditarTexto", () => {
  it("quem pediu edita só em aberta/aguardando", () => {
    expect(podeEditarTexto("aberta", pediu)).toBe(true);
    expect(podeEditarTexto("aguardando", pediu)).toBe(true);
    expect(podeEditarTexto("em_andamento", pediu)).toBe(false);
  });
  it("quem atende edita enquanto não finalizou", () => {
    expect(podeEditarTexto("em_andamento", atende)).toBe(true);
    expect(podeEditarTexto("concluida", atende)).toBe(false);
  });
});

describe("validarSolicitacao", () => {
  const base = { titulo: "Acesso ao ERP", descricao: "", departamento_destino: "tecnologia", categoria: "acesso" as const, prioridade: "media" as const, prazo: null };
  it("aceita uma solicitação válida", () => {
    expect(validarSolicitacao(base, "2026-12-20")).toEqual({});
  });
  it("aponta título curto, área vazia e prazo no passado", () => {
    const e = validarSolicitacao({ ...base, titulo: " a ", departamento_destino: "", prazo: "2026-12-01" }, "2026-12-20");
    expect(Object.keys(e).sort()).toEqual(["departamento_destino", "prazo", "titulo"]);
  });
});

describe("solicitacaoAtrasada", () => {
  it("só conta em aberto com prazo vencido", () => {
    expect(solicitacaoAtrasada({ status: "aberta", prazo: "2026-12-19" }, "2026-12-20")).toBe(true);
    expect(solicitacaoAtrasada({ status: "aberta", prazo: "2026-12-20" }, "2026-12-20")).toBe(false);
    expect(solicitacaoAtrasada({ status: "concluida", prazo: "2026-12-01" }, "2026-12-20")).toBe(false);
    expect(solicitacaoAtrasada({ status: "aberta", prazo: null }, "2026-12-20")).toBe(false);
  });
});

describe("filtrarPorAba", () => {
  const lista = [
    { id: "1", solicitante_id: "eu", departamento_destino: "rh", responsavel_id: null },
    { id: "2", solicitante_id: "ana", departamento_destino: "tecnologia", responsavel_id: null },
    { id: "3", solicitante_id: "ana", departamento_destino: "rh", responsavel_id: "eu" },
  ];
  const atendo = (d: string) => d === "tecnologia";
  it("separa recebidas, enviadas e todas", () => {
    expect(filtrarPorAba(lista, "enviadas", "eu", atendo).map((s) => s.id)).toEqual(["1"]);
    expect(filtrarPorAba(lista, "recebidas", "eu", atendo).map((s) => s.id)).toEqual(["2", "3"]);
    expect(filtrarPorAba(lista, "todas", "eu", atendo)).toHaveLength(3);
  });
});

describe("descreverEvento", () => {
  const nomes = { pessoa: (id: string | null) => (id === "u1" ? "Ana" : "?"), area: (id: string | null) => (id === "rh" ? "RH" : id ?? "—") };
  it("descreve cada tipo de evento", () => {
    expect(descreverEvento({ tipo: "criada", de: null, para: "rh" }, nomes)).toBe("abriu a solicitação para RH");
    expect(descreverEvento({ tipo: "status", de: "aberta", para: "concluida" }, nomes)).toBe("mudou a situação para Concluída");
    expect(descreverEvento({ tipo: "responsavel", de: null, para: "u1" }, nomes)).toBe("atribuiu a Ana");
    expect(descreverEvento({ tipo: "responsavel", de: "u1", para: null }, nomes)).toBe("removeu o responsável");
    expect(descreverEvento({ tipo: "prazo", de: null, para: "2026-12-31" }, nomes)).toBe("definiu o prazo para 31/12/2026");
  });
});
