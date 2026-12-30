import { supabase } from "../supabase";
import type { ClassificacaoPipeline, DestinoLead, EtapaLead, TipoOrigem } from "../leads";

// Tabelas novas (migration 023) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

export interface OrigemLead {
  id: string;
  nome: string;
  tipo: TipoOrigem;
  formulario_id: string | null;
  chave: string;
  ativa: boolean;
  total_leads: number;
  ultimo_lead_em: string | null;
  /** Lead novo sem responsável cai para esta pessoa (migration 037). */
  responsavel_padrao_id: string | null;
  criado_em: string;
  formulario?: { id: string; titulo: string } | null;
}

export interface LeadDB {
  id: string;
  numero: number;
  origem_id: string;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  dados: Record<string, unknown>;
  etapa: EtapaLead;
  responsavel_id: string | null;
  motivo_recusa: string | null;
  cliente_id: string | null;
  parceiro_id: string | null;
  destino: DestinoLead | null;
  criado_em: string;
  atualizado_em: string;
  convertido_em: string | null;
  responsavel?: { id: string; nome: string } | null;
}

export interface NotaLead {
  id: string;
  autor_id: string;
  conteudo: string;
  criado_em: string;
  autor?: { id: string; nome: string } | null;
}

export interface EventoLead {
  id: string;
  autor_id: string | null;
  tipo: "entrou" | "etapa" | "responsavel" | "convertido";
  de: string | null;
  para: string | null;
  criado_em: string;
  autor?: { id: string; nome: string } | null;
}

export async function listarOrigens(): Promise<OrigemLead[]> {
  const { data, error } = await db("lead_origens")
    .select("*, formulario:formularios(id,titulo)")
    .order("criado_em");
  if (error) throw error;
  return data ?? [];
}

export async function criarOrigem(o: { nome: string; tipo: TipoOrigem; formulario_id?: string | null }): Promise<OrigemLead> {
  const { data, error } = await db("lead_origens")
    .insert({ nome: o.nome.trim(), tipo: o.tipo, formulario_id: o.formulario_id ?? null })
    .select("*, formulario:formularios(id,titulo)")
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarOrigem(id: string, m: Partial<Pick<OrigemLead, "nome" | "ativa" | "chave" | "responsavel_padrao_id">>): Promise<OrigemLead> {
  const { data, error } = await db("lead_origens").update(m).eq("id", id).select("*, formulario:formularios(id,titulo)").single();
  if (error) throw error;
  return data;
}

export async function listarLeads(): Promise<LeadDB[]> {
  const { data, error } = await db("leads")
    .select("*, responsavel:profiles!leads_responsavel_id_fkey(id,nome)")
    .order("criado_em", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return data ?? [];
}

export async function obterLead(id: string): Promise<LeadDB> {
  const { data, error } = await db("leads")
    .select("*, responsavel:profiles!leads_responsavel_id_fkey(id,nome)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarLead(
  id: string,
  m: Partial<Pick<LeadDB, "etapa" | "responsavel_id" | "motivo_recusa" | "nome" | "email" | "telefone">>,
): Promise<LeadDB> {
  const { data, error } = await db("leads")
    .update(m)
    .eq("id", id)
    .select("*, responsavel:profiles!leads_responsavel_id_fkey(id,nome)")
    .single();
  if (error) throw error;
  return data;
}

export async function converterLead(
  id: string,
  destino: DestinoLead,
  extra?: { produto?: string; classificacao?: ClassificacaoPipeline },
): Promise<string> {
  const { data, error } = await rpc("converter_lead", {
    p_lead: id,
    p_destino: destino,
    p_produto: extra?.produto?.trim() || null,
    p_classificacao: extra?.classificacao ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function importarLeads(origem: string, linhas: Record<string, string>[]): Promise<{ importados: number; ignorados: number }> {
  const { data, error } = await rpc("importar_leads", { p_origem: origem, p_linhas: linhas });
  if (error) throw error;
  const r = Array.isArray(data) ? data[0] : data;
  return { importados: r?.importados ?? 0, ignorados: r?.ignorados ?? 0 };
}

export async function listarNotas(lead: string): Promise<NotaLead[]> {
  const { data, error } = await db("lead_notas")
    .select("*, autor:profiles!lead_notas_autor_id_fkey(id,nome)")
    .eq("lead_id", lead)
    .order("criado_em");
  if (error) throw error;
  return data ?? [];
}

export async function anotar(lead: string, conteudo: string): Promise<NotaLead> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await db("lead_notas")
    .insert({ lead_id: lead, conteudo: conteudo.trim(), autor_id: auth.user?.id })
    .select("*, autor:profiles!lead_notas_autor_id_fkey(id,nome)")
    .single();
  if (error) throw error;
  return data;
}

export async function listarEventos(lead: string): Promise<EventoLead[]> {
  const { data, error } = await db("lead_eventos")
    .select("*, autor:profiles!lead_eventos_autor_id_fkey(id,nome)")
    .eq("lead_id", lead)
    .order("criado_em");
  if (error) throw error;
  return data ?? [];
}

/** Quem pode ser responsável (admins + gestores/membros de Comercial, Marketing e Operações). */
export async function listarResponsaveisLeads(): Promise<{ id: string; nome: string }[]> {
  const res = await Promise.all(
    ["comercial", "mkt", "ops"].map((d) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.rpc as any)("atendentes_solicitacao", { p_departamento: d }),
    ),
  );
  const todos = res.flatMap((r) => r.data ?? []) as { id: string; nome: string }[];
  return [...new Map(todos.map((p) => [p.id, p])).values()].sort((x, y) => x.nome.localeCompare(y.nome));
}

export function mensagemErroLead(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (/row-level security/i.test(m)) return "Você não tem permissão para esta ação.";
    if (/lead_origens_formulario_id_key|duplicate key/i.test(m)) return "Esse formulário já está ligado a outra origem.";
    return m;
  }
  return "Erro desconhecido";
}

export const ENDPOINT_SITE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lead-entrada`;
