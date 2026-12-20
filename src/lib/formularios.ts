// Regras puras dos Formulários (espelham a migration 020; o banco valida de novo).

export type TipoCampo = "texto_curto" | "texto_longo" | "numero" | "data" | "email" | "escolha" | "multipla" | "sim_nao";
export type StatusFormulario = "rascunho" | "aberto" | "encerrado";

export interface Campo {
  id: string;
  tipo: TipoCampo;
  rotulo: string;
  obrigatorio: boolean;
  ajuda?: string;
  opcoes?: string[];
}

export type ValorResposta = string | number | boolean | string[];
export type Respostas = Record<string, ValorResposta | null | undefined>;

export const TIPOS_CAMPO: Record<TipoCampo, { rotulo: string; temOpcoes: boolean }> = {
  texto_curto: { rotulo: "Texto curto", temOpcoes: false },
  texto_longo: { rotulo: "Texto longo", temOpcoes: false },
  numero: { rotulo: "Número", temOpcoes: false },
  data: { rotulo: "Data", temOpcoes: false },
  email: { rotulo: "E-mail", temOpcoes: false },
  escolha: { rotulo: "Escolha única", temOpcoes: true },
  multipla: { rotulo: "Múltipla escolha", temOpcoes: true },
  sim_nao: { rotulo: "Sim ou não", temOpcoes: false },
};

export const STATUS_FORMULARIO: Record<StatusFormulario, { rotulo: string; tom: "default" | "success" | "warning" }> = {
  rascunho: { rotulo: "Rascunho", tom: "default" },
  aberto: { rotulo: "Recebendo respostas", tom: "success" },
  encerrado: { rotulo: "Encerrado", tom: "warning" },
};

export const MAX_CAMPOS = 50;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Gera um id curto e único entre os campos existentes. */
export function novoIdCampo(existentes: string[]): string {
  let n = existentes.length + 1;
  while (existentes.includes(`c${n}`)) n++;
  return `c${n}`;
}

export function novoCampo(tipo: TipoCampo, existentes: string[]): Campo {
  return {
    id: novoIdCampo(existentes),
    tipo,
    rotulo: "",
    obrigatorio: false,
    ...(TIPOS_CAMPO[tipo].temOpcoes ? { opcoes: ["Opção 1", "Opção 2"] } : {}),
  };
}

/** Prepara os campos para gravar: tira espaços, remove opções vazias e o que não se aplica ao tipo. */
export function normalizarCampos(campos: Campo[]): Campo[] {
  return campos.map((c) => {
    const base: Campo = { id: c.id, tipo: c.tipo, rotulo: c.rotulo.trim(), obrigatorio: !!c.obrigatorio };
    const ajuda = c.ajuda?.trim();
    if (ajuda) base.ajuda = ajuda;
    if (TIPOS_CAMPO[c.tipo].temOpcoes) base.opcoes = (c.opcoes ?? []).map((o) => o.trim()).filter(Boolean);
    return base;
  });
}

/** Erro do primeiro problema na estrutura (mesmas regras do banco) ou null. */
export function validarCampos(campos: Campo[]): string | null {
  if (campos.length > MAX_CAMPOS) return `Use no máximo ${MAX_CAMPOS} perguntas`;
  const ids = new Set<string>();
  for (const [i, c] of campos.entries()) {
    const n = `Pergunta ${i + 1}`;
    if (!/^[a-z0-9_]{1,40}$/.test(c.id) || ids.has(c.id)) return `${n}: identificador inválido`;
    ids.add(c.id);
    const r = c.rotulo.trim();
    if (!r) return `${n}: escreva o texto da pergunta`;
    if (r.length > 200) return `${n}: use até 200 caracteres`;
    if ((c.ajuda ?? "").length > 300) return `${n}: texto de ajuda muito longo`;
    if (TIPOS_CAMPO[c.tipo].temOpcoes) {
      const ops = (c.opcoes ?? []).map((o) => o.trim()).filter(Boolean);
      if (ops.length < 1 || ops.length > 30) return `${n}: use de 1 a 30 opções`;
      if (ops.some((o) => o.length > 120)) return `${n}: opções com até 120 caracteres`;
      if (new Set(ops).size !== ops.length) return `${n}: há opções repetidas`;
    }
  }
  return null;
}

const vazio = (v: unknown) =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

/** Erros por campo (id → mensagem). Vazio quando está tudo certo. */
export function validarRespostas(campos: Campo[], respostas: Respostas): Record<string, string> {
  const e: Record<string, string> = {};
  for (const c of campos) {
    const v = respostas[c.id];
    if (vazio(v)) {
      if (c.obrigatorio) e[c.id] = "Obrigatória";
      continue;
    }
    const s = typeof v === "string" ? v.trim() : "";
    switch (c.tipo) {
      case "texto_curto":
        if (s.length > 300) e[c.id] = "Use até 300 caracteres";
        break;
      case "texto_longo":
        if (s.length > 5000) e[c.id] = "Use até 5.000 caracteres";
        break;
      case "email":
        if (!EMAIL.test(s)) e[c.id] = "E-mail inválido";
        break;
      case "numero": {
        const t = typeof v === "number" ? String(v) : s.replace(",", ".");
        if (!/^-?\d{1,15}(\.\d{1,6})?$/.test(t)) e[c.id] = "Número inválido";
        break;
      }
      case "data":
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) e[c.id] = "Data inválida";
        break;
      case "escolha":
        if (!(c.opcoes ?? []).includes(s)) e[c.id] = "Escolha uma opção";
        break;
      case "multipla":
        if (!Array.isArray(v) || v.some((o) => !(c.opcoes ?? []).includes(o))) e[c.id] = "Opção inválida";
        break;
      case "sim_nao":
        if (typeof v !== "boolean") e[c.id] = "Responda sim ou não";
        break;
    }
  }
  return e;
}

/** Texto de uma resposta para mostrar na tabela/CSV. */
export function formatarResposta(campo: Campo, valor: unknown): string {
  if (vazio(valor)) return "";
  switch (campo.tipo) {
    case "sim_nao":
      return valor === true ? "Sim" : valor === false ? "Não" : String(valor);
    case "multipla":
      return Array.isArray(valor) ? valor.join(", ") : String(valor);
    case "data": {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor));
      return m ? `${m[3]}/${m[2]}/${m[1]}` : String(valor);
    }
    case "numero":
      return String(valor).replace(".", ",");
    default:
      return String(valor);
  }
}

export interface RespostaLinha {
  criado_em: string;
  origem: "interno" | "publico";
  nome: string | null;
  email: string | null;
  respostas: Record<string, unknown>;
}

function celula(v: string): string {
  // Evita fórmulas no Excel (=, +, -, @) e escapa aspas/separadores
  let t = v;
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/**
 * CSV pronto para o Excel em português: separador ";", BOM UTF-8 e quebra CRLF.
 * Colunas: data, origem, nome, e-mail e uma por pergunta (na ordem atual).
 */
export function respostasParaCsv(campos: Campo[], linhas: RespostaLinha[], fuso = "America/Sao_Paulo"): string {
  const cab = ["Data", "Origem", "Nome", "E-mail", ...campos.map((c) => c.rotulo)];
  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" });
  const corpo = linhas.map((l) => [
    fmt.format(new Date(l.criado_em)),
    l.origem === "publico" ? "Link público" : "RiseOS",
    l.nome ?? "",
    l.email ?? "",
    ...campos.map((c) => formatarResposta(c, l.respostas[c.id])),
  ]);
  return "﻿" + [cab, ...corpo].map((r) => r.map(celula).join(";")).join("\r\n") + "\r\n";
}

export function nomeArquivoCsv(titulo: string, hoje: string): string {
  const base = titulo
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "formulario";
  return `${base}-respostas-${hoje}.csv`;
}

/** Endereço do link público. */
export const linkPublico = (origem: string, codigo: string) => `${origem}/f/${codigo}`;
