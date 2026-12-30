// Regras puras dos Leads (migration 023).

export type EtapaLead = "aguardando" | "contactado" | "avaliacao" | "recusado" | "convertido";
export type TipoOrigem = "formulario" | "site" | "importacao";
export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";

export const ETAPAS: { valor: EtapaLead; rotulo: string; tom: Tom; cor: string }[] = [
  { valor: "aguardando", rotulo: "Aguardando contato", tom: "default", cor: "var(--rise-fg-3)" },
  { valor: "contactado", rotulo: "Contactado", tom: "info", cor: "var(--rise-info)" },
  { valor: "avaliacao", rotulo: "Em avaliação", tom: "warning", cor: "var(--rise-warn)" },
  { valor: "recusado", rotulo: "Recusado", tom: "error", cor: "var(--rise-neg)" },
  { valor: "convertido", rotulo: "Convertido", tom: "success", cor: "var(--rise-pos)" },
];
export const etapaInfo = (e: EtapaLead) => ETAPAS.find((x) => x.valor === e) ?? ETAPAS[0];

export const TIPOS_ORIGEM: Record<TipoOrigem, { rotulo: string; descricao: string }> = {
  formulario: { rotulo: "Formulário do RiseOS", descricao: "Cada resposta do formulário vira um lead." },
  site: { rotulo: "Site da Rise", descricao: "O site envia cada cadastro automaticamente, com uma chave secreta." },
  importacao: { rotulo: "Importação de planilha", descricao: "Leads carregados de um arquivo CSV." },
};

export interface LeadBase {
  etapa: EtapaLead;
  criado_em: string;
  email: string | null;
  telefone: string | null;
  convertido_em: string | null;
}

/**
 * Para onde dá para mover um lead manualmente (conversão é só pelo botão).
 * Admin move livremente, inclusive tirando um lead de "Convertido".
 */
export function etapasPermitidas(atual: EtapaLead, admin = false): EtapaLead[] {
  if (atual === "convertido" && !admin) return [];
  return (["aguardando", "contactado", "avaliacao", "recusado"] as EtapaLead[]).filter((e) => e !== atual);
}

/** Para onde o lead vai no Comercial ao ser convertido (migration 024). */
export type DestinoLead = "carteira_assessores" | "assessores" | "infraestrutura" | "fidc_like";
export type ClassificacaoPipeline = "originador" | "distribuidor" | "infra_outros";

export const DESTINOS: Record<DestinoLead, {
  rotulo: string; descricao: string; pipeline: boolean; classificacao: ClassificacaoPipeline | null; link: string;
}> = {
  fidc_like: {
    rotulo: "FIDC Like", descricao: "Entra no pipeline FIDC Like como \"Em Conversa\".",
    pipeline: true, classificacao: "infra_outros", link: "/departamentos/comercial?trilha=fidc_like",
  },
  infraestrutura: {
    rotulo: "Infraestrutura", descricao: "Entra no pipeline de Infraestrutura como \"Em Conversa\".",
    pipeline: true, classificacao: "originador", link: "/departamentos/comercial?trilha=infraestrutura",
  },
  assessores: {
    rotulo: "Assessores › Pipeline de distribuição", descricao: "Entra no pipeline de distribuição como \"Em Conversa\".",
    pipeline: true, classificacao: "distribuidor", link: "/departamentos/comercial?trilha=assessores&visao=distribuicao",
  },
  carteira_assessores: {
    rotulo: "Assessores › Carteira de assessores", descricao: "Vira um assessor na carteira (pessoa física, qualificado).",
    pipeline: false, classificacao: null, link: "/departamentos/comercial?trilha=assessores&visao=carteira",
  },
};

const mesDe = (iso: string) => iso.slice(0, 7);

export function indicadores(leads: LeadBase[], agora = new Date()) {
  const esteMes = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
  const ant = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const mesAnterior = `${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, "0")}`;
  const noMes = leads.filter((l) => mesDe(l.criado_em) === esteMes).length;
  const noAnterior = leads.filter((l) => mesDe(l.criado_em) === mesAnterior).length;
  const convertidos = leads.filter((l) => l.etapa === "convertido").length;
  const fechados = leads.filter((l) => l.etapa === "convertido" || l.etapa === "recusado").length;
  return {
    total: leads.length,
    noMes,
    variacaoMes: noAnterior > 0 ? Math.round(((noMes - noAnterior) / noAnterior) * 100) : null,
    aguardando: leads.filter((l) => l.etapa === "aguardando").length,
    convertidos,
    taxaConversao: leads.length ? Math.round((convertidos / leads.length) * 100) : 0,
    taxaSobreFechados: fechados ? Math.round((convertidos / fechados) * 100) : null,
  };
}

/** E-mails que aparecem em mais de um lead (para marcar possíveis duplicados). */
export function emailsRepetidos(leads: { email: string | null }[]): Set<string> {
  const c = new Map<string, number>();
  for (const l of leads) if (l.email) c.set(l.email.toLowerCase(), (c.get(l.email.toLowerCase()) ?? 0) + 1);
  return new Set([...c].filter(([, n]) => n > 1).map(([e]) => e));
}

/** Link de WhatsApp a partir de um telefone brasileiro (ou null). */
export function linkWhatsApp(telefone: string | null): string | null {
  if (!telefone) return null;
  let d = telefone.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 && d.length <= 13 ? `https://wa.me/${d}` : null;
}

/** Linhas do CSV (já lidas) → objetos limpos, sem colunas vazias. */
export function linhasCsvParaDados(linhas: Record<string, unknown>[]): Record<string, string>[] {
  return linhas
    .map((l) => {
      const o: Record<string, string> = {};
      for (const [k, v] of Object.entries(l)) {
        const chave = String(k ?? "").trim();
        const valor = v === null || v === undefined ? "" : String(v).trim();
        if (chave && valor) o[chave.slice(0, 120)] = valor.slice(0, 2000);
      }
      return o;
    })
    .filter((o) => Object.keys(o).length > 0);
}

export interface LeadExport {
  numero: number;
  criado_em: string;
  origem: string;
  etapa: EtapaLead;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  responsavel: string | null;
  dados: Record<string, unknown>;
}

function celula(v: string): string {
  let t = v;
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** CSV para Excel em português: colunas fixas + uma por campo extra encontrado. */
export function leadsParaCsv(leads: LeadExport[], fuso = "America/Sao_Paulo"): string {
  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" });
  const extras = [...new Set(leads.flatMap((l) => Object.keys(l.dados ?? {})))];
  const cab = ["Nº", "Data", "Origem", "Etapa", "Nome", "E-mail", "Telefone", "Responsável", ...extras];
  const corpo = leads.map((l) => [
    String(l.numero),
    fmt.format(new Date(l.criado_em)),
    l.origem,
    etapaInfo(l.etapa).rotulo,
    l.nome ?? "",
    l.email ?? "",
    l.telefone ?? "",
    l.responsavel ?? "",
    ...extras.map((k) => {
      const v = l.dados?.[k];
      return v === null || v === undefined ? "" : String(v);
    }),
  ]);
  return "﻿" + [cab, ...corpo].map((r) => r.map(celula).join(";")).join("\r\n") + "\r\n";
}

/** Trecho de código para o time do site enviar os cadastros. */
export function exemploCodigoSite(endpoint: string, chave: string): string {
  return `// Envie cada cadastro do site para o RiseOS (uma chamada por cadastro)
fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    chave: "${chave}",
    dados: {
      nome: form.nome.value,
      email: form.email.value,
      telefone: form.telefone.value,
      // ...qualquer outro campo do formulário (ex.: "valor-aporte": "50k-200k")
    },
  }),
});`;
}

/** Chave nova (48 caracteres) gerada no navegador. */
export function gerarChave(): string {
  const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(48));
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join("");
}

// ── Exibição dos "dados recebidos" ───────────────────────────────────────────

const SIGLAS = new Set(["lgpd", "cpf", "cnpj", "url", "utm", "id", "aum", "ip", "uf"]);

/** "consentimentoLGPD" / "data_hora" / "utm-source" → "Consentimento LGPD" / "Data hora" / "UTM source". */
export function rotuloCampo(chave: string): string {
  const partes = chave
    .replace(/([a-zà-ú0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_\-.]+/)
    .filter(Boolean)
    .map((p) => (SIGLAS.has(p.toLowerCase()) ? p.toUpperCase() : p.toLowerCase()));
  if (!partes.length) return chave;
  const [primeira, ...resto] = partes;
  const cap = SIGLAS.has(primeira.toLowerCase()) ? primeira : primeira.charAt(0).toUpperCase() + primeira.slice(1);
  return [cap, ...resto].join(" ");
}

/** Valor legível: true/false → Sim/Não, listas separadas por vírgula, objetos em JSON. */
export function textoCampo(v: unknown): string {
  if (v === true || v === "true") return "Sim";
  if (v === false || v === "false") return "Não";
  if (Array.isArray(v)) return v.map((x) => textoCampo(x)).join(", ");
  if (v && typeof v === "object") return JSON.stringify(v);
  return String(v ?? "");
}

export const ehLink = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

/** Link curto para exibir: domínio + caminho, sem query string longa. */
export function linkCurto(url: string, max = 60): string {
  try {
    const u = new URL(url.trim());
    const base = `${u.hostname.replace(/^www\./, "")}${u.pathname === "/" ? "" : u.pathname}`;
    const curto = u.search ? `${base}?…` : base;
    return curto.length > max ? `${curto.slice(0, max - 1)}…` : curto;
  } catch {
    return url.length > max ? `${url.slice(0, max - 1)}…` : url;
  }
}
