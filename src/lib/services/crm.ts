import { supabase } from "../supabase";
import { formatBRLCompact } from "../format";
import type { TipoInteracao } from "./pipeline";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export type CRMSegmento = "b2b_ofertas" | "b2b_infra" | "b2c";

export const SEGMENTO_CONFIG: Record<CRMSegmento, { label: string; color: string }> = {
  b2b_ofertas: { label: "B2B Ofertas", color: "var(--rise-brand)" },
  b2b_infra:   { label: "B2B Infra",   color: "var(--rise-info)" },
  b2c:         { label: "B2C",         color: "var(--rise-warn)" },
};

// Classificação qualitativa dos assessores (PRD Comercial & CRM, Módulo 2)
export type CategoriaAssessor = "nativo" | "comprometido" | "potencial";

export const CATEGORIA_ASSESSOR: Record<CategoriaAssessor, { label: string; color: string; descricao: string }> = {
  nativo:       { label: "Nativo",       color: "var(--rise-brand)", descricao: "Opera exclusivamente dentro da esteira Rise" },
  comprometido: { label: "Comprometido", color: "var(--rise-info)", descricao: "Possui carteira alocada e fluxo contínuo" },
  potencial:    { label: "Potencial",    color: "var(--rise-warn)", descricao: "Em fase de ativação ou mapeamento de base" },
};

export interface CRMCliente {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  empresa: string | null;
  tipo: "pj" | "pf";
  /** Legado (B2B/B2C), substituído por categoria_assessor. Não é mais exibido. */
  segmento: CRMSegmento | null;
  categoria_assessor: CategoriaAssessor | null;
  status: "lead" | "prospecto" | "qualificado" | "ativo" | "inativo";
  responsavel_id: string | null;
  originador_id: string | null;
  valor_potencial: number;
  prioridade: "baixa" | "media" | "alta";
  prazo: string | null;
  notas: string | null;
  persona: string[] | null;
  criado_em: string;
  atualizado_em: string;
  responsavel?: { id: string; nome: string; avatar_url: string | null } | null;
  originador?: { id: string; nome: string; avatar_url: string | null } | null;
  operacoes?: CRMOperacao[];
}

export type CRMOpStatus =
  | "em_estruturacao"
  | "lancada"
  | "distribuindo"
  | "meta_atingida"
  | "pausada"
  | "encerrada";

export const OP_STATUS_CONFIG: Record<CRMOpStatus, { label: string; color: string }> = {
  em_estruturacao: { label: "Em Estruturação", color: "var(--rise-info)" },
  lancada:         { label: "Lançada",          color: "var(--rise-warn)" },
  distribuindo:    { label: "Distribuindo",      color: "var(--rise-brand)" },
  meta_atingida:   { label: "Meta Atingida",     color: "var(--rise-pos)" },
  pausada:         { label: "Pausada",           color: "var(--rise-neg)" },
  encerrada:       { label: "Encerrada",         color: "#555"    },
};

export const OP_FLOW: CRMOpStatus[] = ["em_estruturacao", "lancada", "distribuindo", "meta_atingida"];

export interface CRMOperacao {
  id: string;
  cliente_id: string | null;
  titulo: string;
  tipo: string | null;
  status: CRMOpStatus;
  responsavel_id: string | null;
  originador_id: string | null;
  valor: number;
  valor_estruturado: number | null;
  valor_distribuido: number | null;
  data_inicio: string | null;
  proximo_followup: string | null;
  prioridade: "baixa" | "media" | "alta";
  prazo: string | null;
  descricao: string | null;
  criado_em: string;
  atualizado_em: string;
  responsavel?: { id: string; nome: string; avatar_url: string | null } | null;
  originador?: { id: string; nome: string; avatar_url: string | null } | null;
  cliente?: { id: string; nome: string } | null;
}

export interface CRMComentario {
  id: string;
  operacao_id: string;
  usuario_id: string;
  conteudo: string;
  criado_em: string;
  usuario?: { id: string; nome: string; avatar_url: string | null } | null;
}

export interface CRMClienteNota {
  id: string;
  cliente_id: string;
  usuario_id: string;
  tipo: TipoInteracao;
  conteudo: string;
  criado_em: string;
  usuario?: { id: string; nome: string; avatar_url: string | null } | null;
}

export async function getClientes(filtros?: {
  status?: string;
  tipo?: string;
  segmento?: string;
}): Promise<CRMCliente[]> {
  let q = db("crm_clientes")
    .select("*, responsavel:profiles!responsavel_id(id,nome,avatar_url), originador:profiles!originador_id(id,nome,avatar_url)")
    .order("criado_em", { ascending: false });

  if (filtros?.status && filtros.status !== "todos") q = q.eq("status", filtros.status);
  if (filtros?.tipo && filtros.tipo !== "todos") q = q.eq("tipo", filtros.tipo);
  if (filtros?.segmento && filtros.segmento !== "todos") q = q.eq("segmento", filtros.segmento);

  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function criarCliente(
  c: Omit<CRMCliente, "id" | "criado_em" | "atualizado_em" | "responsavel" | "originador" | "operacoes">
): Promise<CRMCliente> {
  const { data, error } = await db("crm_clientes").insert(c).select("*").single();
  if (error) throw error;
  return data;
}

export async function atualizarCliente(id: string, updates: Partial<CRMCliente>): Promise<void> {
  const { error } = await db("crm_clientes")
    .update({ ...updates, atualizado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getOperacoes(filtros?: {
  status?: string;
  cliente_id?: string;
}): Promise<CRMOperacao[]> {
  let q = db("crm_operacoes")
    .select("*, responsavel:profiles!responsavel_id(id,nome,avatar_url), originador:profiles!originador_id(id,nome,avatar_url), cliente:crm_clientes(id,nome,tipo)")
    .order("criado_em", { ascending: false });

  if (filtros?.status && filtros.status !== "todos") q = q.eq("status", filtros.status);
  if (filtros?.cliente_id) q = q.eq("cliente_id", filtros.cliente_id);

  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function criarOperacao(
  o: Omit<CRMOperacao, "id" | "criado_em" | "atualizado_em" | "responsavel" | "originador" | "cliente">
): Promise<CRMOperacao> {
  const { data, error } = await db("crm_operacoes").insert(o).select("*").single();
  if (error) throw error;
  return data;
}

export async function atualizarOperacao(id: string, updates: Partial<CRMOperacao>): Promise<void> {
  const { error } = await db("crm_operacoes")
    .update({ ...updates, atualizado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getComentarios(operacaoId: string): Promise<CRMComentario[]> {
  const { data, error } = await db("crm_operacao_comentarios")
    .select("*, usuario:profiles!usuario_id(id,nome,avatar_url)")
    .eq("operacao_id", operacaoId)
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function criarComentario(
  operacaoId: string,
  usuarioId: string,
  conteudo: string,
): Promise<CRMComentario> {
  const { data, error } = await db("crm_operacao_comentarios")
    .insert({ operacao_id: operacaoId, usuario_id: usuarioId, conteudo })
    .select("*, usuario:profiles!usuario_id(id,nome,avatar_url)")
    .single();
  if (error) throw error;
  return data;
}

export async function getNotasCliente(clienteId: string): Promise<CRMClienteNota[]> {
  const { data, error } = await db("crm_cliente_notas")
    .select("*, usuario:profiles!usuario_id(id,nome,avatar_url)")
    .eq("cliente_id", clienteId)
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function criarNotaCliente(
  clienteId: string,
  usuarioId: string,
  conteudo: string,
  tipo: TipoInteracao = "nota",
): Promise<CRMClienteNota> {
  const { data, error } = await db("crm_cliente_notas")
    .insert({ cliente_id: clienteId, usuario_id: usuarioId, conteudo, tipo })
    .select("*, usuario:profiles!usuario_id(id,nome,avatar_url)")
    .single();
  if (error) throw error;
  return data;
}

export const fmtValor = formatBRLCompact;
