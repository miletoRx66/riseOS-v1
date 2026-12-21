import { supabase } from "../supabase";
import type {
  CategoriaSolicitacao, NovaSolicitacao, PrioridadeSolicitacao, StatusSolicitacao,
} from "../solicitacoes";

// Tabelas novas (migration 019) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

type Pessoa = { id: string; nome: string } | null;

export interface SolicitacaoDB {
  id: string;
  numero: number;
  titulo: string;
  descricao: string;
  categoria: CategoriaSolicitacao;
  prioridade: PrioridadeSolicitacao;
  status: StatusSolicitacao;
  solicitante_id: string;
  departamento_origem: string | null;
  departamento_destino: string;
  responsavel_id: string | null;
  prazo: string | null;
  resolucao: string | null;
  criado_em: string;
  atualizado_em: string;
  concluido_em: string | null;
  solicitante?: Pessoa;
  responsavel?: Pessoa;
}

export interface ComentarioSolicitacao {
  id: string;
  solicitacao_id: string;
  autor_id: string;
  conteudo: string;
  criado_em: string;
  autor?: Pessoa;
}

export interface EventoSolicitacao {
  id: string;
  autor_id: string | null;
  tipo: string;
  de: string | null;
  para: string | null;
  criado_em: string;
  autor?: Pessoa;
}

const SELECT =
  "*, solicitante:profiles!solicitacoes_solicitante_id_fkey(id,nome), responsavel:profiles!solicitacoes_responsavel_id_fkey(id,nome)";

export async function listarSolicitacoes(): Promise<SolicitacaoDB[]> {
  const { data, error } = await db("solicitacoes").select(SELECT).order("criado_em", { ascending: false }).limit(500);
  if (error) throw error;
  return data ?? [];
}

/** Solicitações recebidas por um departamento (a RLS limita quem é de fora às próprias). */
export async function listarSolicitacoesDoDepartamento(departamento: string): Promise<SolicitacaoDB[]> {
  const { data, error } = await db("solicitacoes").select(SELECT)
    .eq("departamento_destino", departamento).order("criado_em", { ascending: false }).limit(300);
  if (error) throw error;
  return data ?? [];
}

export async function obterSolicitacao(id: string): Promise<SolicitacaoDB | null> {
  const { data, error } = await db("solicitacoes").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function criarSolicitacao(s: NovaSolicitacao): Promise<SolicitacaoDB> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await db("solicitacoes")
    .insert({
      titulo: s.titulo.trim(),
      descricao: s.descricao.trim(),
      departamento_destino: s.departamento_destino,
      categoria: s.categoria,
      prioridade: s.prioridade,
      prazo: s.prazo || null,
      solicitante_id: auth.user?.id,
    })
    .select(SELECT)
    .single();
  if (error) throw error;
  return data;
}

export type AlteracaoSolicitacao = Partial<
  Pick<SolicitacaoDB, "titulo" | "descricao" | "categoria" | "prioridade" | "status" | "departamento_destino" | "responsavel_id" | "prazo" | "resolucao">
>;

/**
 * Grava sem pedir a linha de volta (numa transferência ela pode sair da vista
 * de quem transferiu, e a RLS recusaria o retorno) e relê em seguida.
 * Retorna null quando a pessoa deixou de ter acesso à solicitação.
 */
export async function atualizarSolicitacao(id: string, mudancas: AlteracaoSolicitacao): Promise<SolicitacaoDB | null> {
  const { error } = await db("solicitacoes").update(mudancas).eq("id", id);
  if (error) throw error;
  return obterSolicitacao(id);
}

export async function listarComentarios(id: string): Promise<ComentarioSolicitacao[]> {
  const { data, error } = await db("solicitacao_comentarios")
    .select("*, autor:profiles!solicitacao_comentarios_autor_id_fkey(id,nome)")
    .eq("solicitacao_id", id)
    .order("criado_em");
  if (error) throw error;
  return data ?? [];
}

export async function comentar(id: string, conteudo: string): Promise<ComentarioSolicitacao> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await db("solicitacao_comentarios")
    .insert({ solicitacao_id: id, conteudo: conteudo.trim(), autor_id: auth.user?.id })
    .select("*, autor:profiles!solicitacao_comentarios_autor_id_fkey(id,nome)")
    .single();
  if (error) throw error;
  return data;
}

export async function listarEventos(id: string): Promise<EventoSolicitacao[]> {
  const { data, error } = await db("solicitacao_eventos")
    .select("*, autor:profiles!solicitacao_eventos_autor_id_fkey(id,nome)")
    .eq("solicitacao_id", id)
    .order("criado_em");
  if (error) throw error;
  return data ?? [];
}

/** Pessoas que podem ser responsáveis numa área. */
export async function listarAtendentes(departamento: string): Promise<{ id: string; nome: string }[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)("atendentes_solicitacao", { p_departamento: departamento });
  if (error) throw error;
  return data ?? [];
}

/** Mensagem amigável para erros do banco (as regras da 019 já vêm em português). */
export function mensagemErro(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (/row-level security/i.test(m)) return "Você não tem permissão para esta ação.";
    if (/solicitacoes_resolucao_obrigatoria/.test(m)) return "Escreva a resolução antes de concluir ou recusar.";
    return m;
  }
  return "Erro desconhecido";
}
