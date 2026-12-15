import { supabase } from "../supabase";
import { gerarCodigoLink } from "../solicitacaoPublica";

/**
 * Links públicos de solicitação (gestão: somente administradores, via RLS)
 * e envio público (Edge Function ticket-publico, sem login).
 */

export interface LinkPublico {
  id: string;
  codigo: string;
  nome: string;
  departamento_id: string | null;
  ativo: boolean;
  total_envios: number;
  ultimo_envio_em: string | null;
  criado_em: string;
}

export interface AnexoTicket {
  id: string;
  nome: string;
  tipo_mime: string;
  tamanho_bytes: number;
  storage_path: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (tabela: string) => (supabase as any).from(tabela);

export async function getLinksPublicos(): Promise<LinkPublico[]> {
  const { data, error } = await db("tickets_links_publicos")
    .select("id, codigo, nome, departamento_id, ativo, total_envios, ultimo_envio_em, criado_em")
    .order("criado_em", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function criarLinkPublico(nome: string, departamentoId: string | null, criadoPor: string): Promise<LinkPublico> {
  const { data, error } = await db("tickets_links_publicos")
    .insert({ codigo: gerarCodigoLink(), nome: nome.trim(), departamento_id: departamentoId, criado_por: criadoPor })
    .select("id, codigo, nome, departamento_id, ativo, total_envios, ultimo_envio_em, criado_em")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function definirLinkAtivo(id: string, ativo: boolean): Promise<void> {
  const { error } = await db("tickets_links_publicos").update({ ativo }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAnexosTicket(ticketId: string): Promise<AnexoTicket[]> {
  const { data, error } = await db("tickets_anexos")
    .select("id, nome, tipo_mime, tamanho_bytes, storage_path")
    .eq("ticket_id", ticketId)
    .order("criado_em");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function urlAnexo(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from("tickets-anexos").createSignedUrl(storagePath, 600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// ─── Público (sem login) ────────────────────────────────────────────────────

async function mensagemDeErro(error: unknown, padrao: string): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const corpo = await (error as any)?.context?.json?.();
    if (corpo?.erro) return corpo.erro;
  } catch {
    /* usa a mensagem padrão */
  }
  return padrao;
}

/** Nome do link se estiver ativo; lança erro se inválido ou desativado. */
export async function buscarLinkPublico(codigo: string): Promise<{ nome: string }> {
  const { data, error } = await supabase.functions.invoke(`ticket-publico?codigo=${encodeURIComponent(codigo)}`, {
    method: "GET",
  });
  if (error) throw new Error(await mensagemDeErro(error, "Link inválido ou desativado"));
  return data as { nome: string };
}

export async function enviarSolicitacao(form: FormData): Promise<{ protocolo: string }> {
  const { data, error } = await supabase.functions.invoke("ticket-publico", { method: "POST", body: form });
  if (error) throw new Error(await mensagemDeErro(error, "Não foi possível enviar. Tente novamente."));
  return data as { protocolo: string };
}
