// Importação de releases por CSV (ex.: exportado do Hous3 Track).
// Tudo puro: lê as linhas, normaliza e compara com o que já existe.
//
// Uma release é a MESMA quando tem o mesmo ID do Track ("ID da release");
// sem ID, o mesmo projeto + número/versão (ou, sem número, projeto + nome).
// Reimportar o mesmo arquivo só atualiza o que mudou — nunca duplica.
//
// Padrão do export do Track: Projeto; Versão; Release; Status; Início;
// Entrega (ET) = entrega prevista; Entrega (backlog) = entrega real, usada
// só quando o status é "Concluída"; Descrição (texto ou JSON do editor);
// ID da release. Também aceita o export enxuto (Projeto; Versão; Release;
// Status; Entrega; Descrição), em que "Entrega" é a única data. As demais colunas (Atrasada, Features, Status da ET) são
// ignoradas: o atraso é calculado pelas datas.

import type { StatusRelease } from "./releases";

export const COLUNAS_MODELO = [
  "projeto", "versao", "nome", "modulo", "status", "inicio", "entrega_prevista", "entrega_real", "p0", "descricao",
  "id_externo",
] as const;
export type Campo = (typeof COLUNAS_MODELO)[number];

const sem = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const APELIDOS: Record<Campo, string[]> = {
  projeto: ["projeto", "project", "projeto nome", "project name", "nome do projeto", "trilha"],
  versao: ["versao", "version", "numero", "release number", "numero da release", "n", "no", "release"],
  nome: ["nome", "name", "titulo", "title", "release name", "nome da release", "release title", "release"],
  modulo: ["modulo", "module", "frente", "area", "epico", "epic"],
  status: ["status", "situacao", "andamento", "state", "estado", "etapa"],
  inicio: ["inicio", "start", "start date", "data inicio", "data de inicio", "started at", "inicio previsto"],
  entrega_prevista: ["entrega prevista", "prevista", "previsao", "due", "due date", "end date", "target date",
    "data entrega", "data de entrega", "prazo", "deadline", "entrega", "release date", "data prevista", "fim",
    "entrega et", "data et", "entrega planejada"],
  entrega_real: ["entrega real", "entregue em", "delivered at", "completed at", "closed at", "data entrega real",
    "data real", "concluida em", "released at", "finished at", "entrega backlog", "data backlog"],
  p0: ["p0", "bloqueador", "blocker", "critico"],
  descricao: ["descricao", "description", "escopo", "scope", "o que entrega", "resumo", "summary", "objetivo", "notes", "observacoes"],
  id_externo: ["id da release", "release id", "id", "id externo", "external id", "track id", "id track"],
};

/** Qual coluna do arquivo vai para cada campo. */
export function mapearColunas(cabecalho: string[]): Partial<Record<Campo, string>> {
  const mapa: Partial<Record<Campo, string>> = {};
  const usados = new Set<string>();
  for (const campo of COLUNAS_MODELO) {
    const achou = cabecalho.find((c) => !usados.has(c) && APELIDOS[campo].includes(sem(c)));
    if (achou) { mapa[campo] = achou; usados.add(achou); }
  }
  return mapa;
}

/** "23/12/2026", "2026-12-23", "2026-12-23T10:00:00Z", "23/12/26" → "2026-12-23" */
export function lerData(v: string | undefined): string | null | "invalida" {
  const s = (v ?? "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return valida(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return valida(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return "invalida";
}
function valida(a: number, m: number, d: number): string | "invalida" {
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "invalida";
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function lerStatus(v: string | undefined): StatusRelease | null | "invalido" {
  const s = sem(v ?? "");
  if (!s) return null;
  if (/^(entregue|done|delivered|completed?|closed|concluid[ao]|finalizad[ao]|released|lancad[ao]|ok)$/.test(s)) return "entregue";
  if (/^(em desenvolvimento|in progress|doing|active|ativa?|em andamento|em curso|desenvolvimento|wip|em progresso|em qa|qa|homologacao|em homologacao|pronta para qa|pronto para qa|ready for qa|em revisao|in review|review)$/.test(s)) return "em_desenvolvimento";
  if (/^(cancelad[ao]|cancelled|canceled|descartad[ao])$/.test(s)) return "cancelada";
  if (/^(adiad[ao]|postponed|on hold|pausad[ao]|delayed)$/.test(s)) return "adiada";
  if (/^(planejad[ao]|planned|todo|to do|backlog|nao iniciad[ao]|not started|comprometid[ao]|aberta?|open)$/.test(s)) return "planejada";
  return "invalido";
}

const lerBool = (v: string | undefined) => /^(sim|s|yes|y|true|1|x|p0)$/i.test((v ?? "").trim());

/** Descrição do Track: texto puro ou JSON do editor ({"type":"doc",...}) → texto. */
export function textoDescricao(bruto: string): string {
  const s = bruto.trim();
  if (!s.startsWith("{")) return s;
  try {
    const doc = JSON.parse(s);
    if (!doc || doc.type !== "doc") return s;
    type No = { type?: string; text?: string; content?: No[] };
    const bloco = (n: No, prefixo = ""): string[] => {
      if (n.type === "text") return [n.text ?? ""];
      const filhos = n.content ?? [];
      if (n.type === "bulletList" || n.type === "orderedList") return filhos.flatMap((f) => bloco(f, "• "));
      if (n.type === "listItem") return [prefixo + filhos.flatMap((f) => bloco(f)).join(" ")];
      if (n.type === "paragraph" || n.type === "heading") return [filhos.flatMap((f) => bloco(f)).join("")];
      return filhos.flatMap((f) => bloco(f, prefixo));
    };
    return bloco(doc).map((l) => l.trim()).filter(Boolean).join("\n");
  } catch {
    return s;
  }
}

/** "1.5 — Distribuição parte 2" → versão 1.5 + nome. */
export function separarVersao(texto: string): { versao: string | null; nome: string } {
  const m = texto.trim().match(/^(?:release\s+|v)?(\d+(?:\.\d+)+)\s*(?:[-–—·:|]\s*)?(.*)$/i);
  return m ? { versao: m[1], nome: m[2].trim() } : { versao: null, nome: texto.trim() };
}

/** Só uma data de entrega no arquivo (ex.: export do Track com a coluna "Entrega"). */
export const arquivoComEntregaUnica = (mapa: Partial<Record<Campo, string>>) =>
  !!mapa.entrega_prevista && !mapa.entrega_real;

export interface LinhaRelease {
  linha: number;
  projeto: string;
  versao: string | null;
  nome: string;
  modulo: string | null;
  status: StatusRelease;
  inicio: string | null;
  entrega_prevista: string;
  entrega_real: string | null;
  p0: boolean;
  descricao: string | null;
  id_externo: string | null;
  /**
   * Arquivo com uma só coluna "Entrega" (sem prevista × real): nas concluídas a
   * data vira a entrega real e a prevista é só uma cópia — não sobrescreve a
   * prevista de uma release que já existe.
   */
  previstaInferida: boolean;
  /** Nome criado a partir do número ("Release 1.5"): não sobrescreve o nome já cadastrado. */
  nomeGerado: boolean;
  avisos: string[];
}

export function lerLinhas(
  linhas: Record<string, unknown>[],
  mapa: Partial<Record<Campo, string>>,
): { validas: LinhaRelease[]; erros: { linha: number; motivo: string }[] } {
  const validas: LinhaRelease[] = [];
  const erros: { linha: number; motivo: string }[] = [];
  linhas.forEach((bruta, i) => {
    const n = i + 2; // linha 1 = cabeçalho
    const v = (c: Campo) => (mapa[c] ? String(bruta[mapa[c]!] ?? "").trim() : "");
    const avisos: string[] = [];
    if (Object.values(bruta).every((x) => !String(x ?? "").trim())) return;

    const projeto = v("projeto");
    if (!projeto) return erros.push({ linha: n, motivo: "Sem projeto" });

    // "2.78.0+ext" é um número válido; só separa quando a coluna traz "número — nome"
    const colVersao = v("versao");
    let versao = !colVersao ? null : /\s/.test(colVersao) ? separarVersao(colVersao).versao ?? colVersao : colVersao;
    let nome = v("nome");
    if (!nome && /\s/.test(colVersao)) nome = separarVersao(colVersao).nome;
    if (nome) {
      // "Release 2.0 — Operações Essenciais": o número já está na coluna de versão
      const s = separarVersao(nome);
      if (s.versao && s.nome && (!versao || /^release\s|^v\d/i.test(nome.trim()) || versao.startsWith(s.versao))) {
        if (!versao) versao = s.versao;
        nome = s.nome;
      }
    }
    const nomeGerado = !nome;
    if (!nome) nome = versao ? `Release ${versao}` : "";
    if (nome.length < 2) return erros.push({ linha: n, motivo: "Sem nome nem número da release" });
    if (versao && versao.length > 20) return erros.push({ linha: n, motivo: "Número/versão com mais de 20 caracteres" });

    const datas = { inicio: lerData(v("inicio")), entrega_prevista: lerData(v("entrega_prevista")), entrega_real: lerData(v("entrega_real")) };
    for (const [k, d] of Object.entries(datas)) {
      if (d === "invalida") return erros.push({ linha: n, motivo: `Data inválida em "${mapa[k as Campo]}"` });
    }
    let inicio = datas.inicio as string | null;
    let prevista = datas.entrega_prevista as string | null;
    let real = datas.entrega_real as string | null;

    const lido = lerStatus(v("status"));
    if (lido === "invalido") avisos.push(`Status "${v("status")}" não reconhecido; usei ${real ? "Entregue" : "Planejada"}`);
    const statusExplicito = lido !== null && lido !== "invalido";
    let status: StatusRelease = statusExplicito ? lido : real ? "entregue" : "planejada";
    // Com status informado, a data real só vale para "entregue" (o Track preenche
    // "Entrega (backlog)" em todas as linhas, inclusive nas planejadas).
    if (statusExplicito && status !== "entregue") real = null;
    const entregaUnica = arquivoComEntregaUnica(mapa);
    let previstaInferida = false;
    if (entregaUnica && status === "entregue" && prevista && !real) {
      real = prevista;
      previstaInferida = true;
    }
    if (status === "entregue" && !real) {
      if (!prevista) return erros.push({ linha: n, motivo: "Entregue sem nenhuma data de entrega" });
      real = prevista;
      avisos.push("Entregue sem data real; usei a entrega prevista");
    }
    if (!prevista) {
      if (!real) return erros.push({ linha: n, motivo: "Sem data de entrega prevista" });
      prevista = real;
    }
    if (inicio && inicio > prevista) { avisos.push("Início depois da entrega prevista; deixei sem início"); inicio = null; }
    if (inicio && real && real < inicio) { avisos.push("Entrega real antes do início; deixei sem início"); inicio = null; }

    validas.push({
      linha: n, projeto, versao, nome: nome.slice(0, 160),
      modulo: v("modulo").slice(0, 60) || null,
      status, inicio, entrega_prevista: prevista, entrega_real: status === "entregue" ? real : null,
      p0: lerBool(v("p0")),
      descricao: textoDescricao(v("descricao")).slice(0, 4000) || null,
      id_externo: v("id_externo").slice(0, 120) || null,
      previstaInferida,
      nomeGerado,
      avisos,
    });
  });
  return { validas, erros };
}

export interface ReleaseExistente {
  id: string;
  projeto_id: string;
  versao: string | null;
  nome: string;
  modulo: string | null;
  status: StatusRelease;
  inicio: string | null;
  entrega_prevista: string;
  entrega_real: string | null;
  p0: boolean;
  descricao: string | null;
  id_externo: string | null;
}

const CAMPOS_COMPARADOS = ["nome", "modulo", "status", "inicio", "entrega_prevista", "entrega_real", "p0", "descricao", "id_externo"] as const;
type CampoComparado = (typeof CAMPOS_COMPARADOS)[number];

/** Campos que a importação pode alterar numa release que já existe. */
export function camposParaAtualizar(l: LinhaRelease, presentes: Partial<Record<Campo, string>>): CampoComparado[] {
  return CAMPOS_COMPARADOS.filter((c) => {
    if (c === "nome") return !l.nomeGerado;
    // status e datas de entrega são sempre recalculados juntos (andam em par no banco)
    if (c === "entrega_prevista") return !l.previstaInferida;
    if (c === "status" || c === "entrega_real") return true;
    if (c === "id_externo") return !!presentes.id_externo && !!l.id_externo;
    return !!presentes[c];
  });
}

export interface PlanoImportacao {
  projetosNovos: string[];
  inserir: LinhaRelease[];
  atualizar: { id: string; linha: LinhaRelease }[];
  iguais: number;
  repetidasNoArquivo: number[];
}

/** O que a importação vai fazer, sem gravar nada. */
export function planejarImportacao(
  linhas: LinhaRelease[],
  projetos: { id: string; nome: string }[],
  existentes: ReleaseExistente[],
  /** Colunas que vieram no arquivo; as ausentes não são comparadas nem apagadas. */
  presentes: Partial<Record<Campo, string>> = Object.fromEntries(COLUNAS_MODELO.map((c) => [c, c])),
): PlanoImportacao {
  const porNome = new Map(projetos.map((p) => [sem(p.nome), p.id]));
  const chave = (projeto: string, versao: string | null, nome: string) =>
    `${projeto}|${versao ? `v:${sem(versao)}` : `n:${sem(nome)}`}`;
  const atuais = new Map(existentes.map((r) => [chave(r.projeto_id, r.versao, r.nome), r]));
  const porIdExterno = new Map(existentes.filter((r) => r.id_externo).map((r) => [r.id_externo!, r]));
  const projetosNovos = new Set<string>();
  const vistos = new Set<string>();
  const plano: PlanoImportacao = { projetosNovos: [], inserir: [], atualizar: [], iguais: 0, repetidasNoArquivo: [] };

  for (const l of linhas) {
    const pid = porNome.get(sem(l.projeto));
    if (!pid) projetosNovos.add(l.projeto);
    const k = l.id_externo ? `id|${l.id_externo}` : chave(pid ?? `novo:${sem(l.projeto)}`, l.versao, l.nome);
    if (vistos.has(k)) { plano.repetidasNoArquivo.push(l.linha); continue; }
    vistos.add(k);
    const atual = (l.id_externo ? porIdExterno.get(l.id_externo) : undefined)
      ?? (pid ? atuais.get(chave(pid, l.versao, l.nome)) : undefined);
    if (!atual) { plano.inserir.push(l); continue; }
    const mudou = camposParaAtualizar(l, presentes).some((c) => (atual[c] ?? null) !== (l[c] ?? null));
    if (mudou) plano.atualizar.push({ id: atual.id, linha: l });
    else plano.iguais++;
  }
  plano.projetosNovos = [...projetosNovos];
  return plano;
}

const celula = (v: string) => (/[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV no mesmo formato do modelo (serve para conferir e reimportar). */
export function releasesParaCsv(
  linhas: { projeto: string; versao: string | null; nome: string; modulo: string | null; status: string; inicio: string | null;
    entrega_prevista: string; entrega_real: string | null; p0: boolean; descricao: string | null; id_externo?: string | null }[],
): string {
  const corpo = linhas.map((r) => [
    r.projeto, r.versao ?? "", r.nome, r.modulo ?? "", r.status, r.inicio ?? "", r.entrega_prevista,
    r.entrega_real ?? "", r.p0 ? "sim" : "", r.descricao ?? "", r.id_externo ?? "",
  ]);
  return "﻿" + [[...COLUNAS_MODELO], ...corpo].map((r) => r.map(celula).join(";")).join("\r\n") + "\r\n";
}
