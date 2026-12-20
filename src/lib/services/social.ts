import { supabase } from "../supabase";
import type { StatusSocial, TipoOpcao } from "../social";

// Tabelas novas (migration 027) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface OpcaoSocial {
  id: string;
  tipo: TipoOpcao;
  rotulo: string;
  cor: string;
  ordem: number;
  ativo: boolean;
}

export interface ConteudoDB {
  id: string;
  titulo: string;
  data: string;
  hora: string | null;
  canais: string[];
  formato_id: string | null;
  objetivo_id: string | null;
  status: StatusSocial;
  responsavel_id: string | null;
  copy: string | null;
  orientacoes: string | null;
  legenda: string | null;
  link_arte: string | null;
  link_publicacao: string | null;
  criado_em: string;
  atualizado_em: string;
  responsavel?: { id: string; nome: string } | null;
}

export type ConteudoInput = Omit<ConteudoDB, "id" | "criado_em" | "atualizado_em" | "responsavel">;

const SELECT = "*, responsavel:profiles!social_conteudos_responsavel_id_fkey(id,nome)";

export async function listarOpcoes(): Promise<OpcaoSocial[]> {
  const { data, error } = await db("social_opcoes").select("*").order("tipo").order("ordem").order("rotulo");
  if (error) throw error;
  return data ?? [];
}

export async function criarOpcao(o: Pick<OpcaoSocial, "tipo" | "rotulo" | "cor" | "ordem">): Promise<void> {
  const { error } = await db("social_opcoes").insert(o);
  if (error) throw error;
}

export async function atualizarOpcao(id: string, o: Partial<Pick<OpcaoSocial, "rotulo" | "cor" | "ativo">>): Promise<void> {
  const { error } = await db("social_opcoes").update(o).eq("id", id);
  if (error) throw error;
}

export async function listarConteudos(): Promise<ConteudoDB[]> {
  const { data, error } = await db("social_conteudos").select(SELECT).order("data").order("hora", { nullsFirst: true });
  if (error) throw error;
  return data ?? [];
}

export async function obterConteudo(id: string): Promise<ConteudoDB | null> {
  const { data, error } = await db("social_conteudos").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function criarConteudo(c: ConteudoInput): Promise<string> {
  const { data, error } = await db("social_conteudos").insert(c).select("id").single();
  if (error) throw error;
  return data.id;
}

export async function atualizarConteudo(id: string, c: Partial<ConteudoInput>): Promise<void> {
  const { error } = await db("social_conteudos").update(c).eq("id", id);
  if (error) throw error;
}

export async function excluirConteudo(id: string): Promise<void> {
  const { error } = await db("social_conteudos").delete().eq("id", id);
  if (error) throw error;
}

/** Quem pode ser responsável: equipe do Marketing (e admins). */
export async function listarEquipeSocial(): Promise<{ id: string; nome: string }[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase.rpc as any)("atendentes_solicitacao", { p_departamento: "mkt" });
  return ((data ?? []) as { id: string; nome: string }[]).sort((a, b) => a.nome.localeCompare(b.nome));
}

export function mensagemErroSocial(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied/i.test(m)) return "Só a equipe de Marketing pode alterar o Social.";
  if (/social_opcoes_uk/.test(m)) return "Já existe uma opção com esse nome.";
  if (/titulo_check/.test(m)) return "Dê um título de 2 a 160 caracteres.";
  if (/links_check/.test(m)) return "Os links precisam começar com http:// ou https://.";
  if (/textos_check/.test(m)) return "Texto longo demais.";
  return m || "Erro desconhecido";
}
