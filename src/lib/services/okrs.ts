import { supabase } from "../supabase";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface OkrDB {
  id: string;
  titulo: string;
  departamento_id: string;
  periodo: string;
  responsavel_id: string;
  data_inicio: string | null;
  data_fim: string | null;
  progresso: number;
  visibilidade: string;
  criado_em: string;
  responsavel?: { id: string; nome: string; avatar_url: string | null } | null;
  key_results?: KeyResultDB[];
}

export interface KeyResultDB {
  id: string;
  okr_id: string;
  descricao: string;
  metrica: string | null;
  valor_inicial: number;
  valor_meta: number;
  valor_atual: number;
  progresso: number;
  unidade: string | null;
  status: string;
}

export async function getOkrs(departamento_id?: string): Promise<OkrDB[]> {
  let query = db("okrs")
    .select(`*, responsavel:profiles!okrs_responsavel_id_fkey(id, nome, avatar_url), key_results(*)`)
    .order("criado_em", { ascending: false });

  if (departamento_id) query = query.eq("departamento_id", departamento_id);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function criarOkr(input: {
  titulo: string;
  departamento_id: string;
  periodo: string;
  responsavel_id: string;
  data_inicio?: string;
  data_fim?: string;
  visibilidade?: string;
}): Promise<OkrDB> {
  const { data, error } = await db("okrs").insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function criarKeyResult(input: {
  okr_id: string;
  descricao: string;
  metrica?: string;
  valor_inicial?: number;
  valor_meta: number;
  unidade?: string;
}): Promise<KeyResultDB> {
  const { data, error } = await db("key_results")
    .insert({ ...input, valor_atual: input.valor_inicial ?? 0, progresso: 0, status: "on_track" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Manda o OKR para a lixeira (migration 021); dá para restaurar. */
export async function deletarOkr(id: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.rpc as any)("mover_para_lixeira", { p_tipo: "okr", p_id: id });
  if (error) throw error;
}

export async function atualizarProgresso(
  krId: string,
  valor_atual: number,
  progresso: number
): Promise<void> {
  const status =
    progresso >= 70 ? "on_track" : progresso >= 40 ? "at_risk" : "in_danger";

  const { error } = await db("key_results")
    .update({ valor_atual, progresso, status })
    .eq("id", krId);

  if (error) throw error;
}

/** Ponto da série histórica de um key result (gravado pelo banco a cada atualização ou check-in). */
export type Confianca = "alta" | "media" | "baixa";

export interface KrSnapshotDB {
  id: string;
  kr_id: string;
  valor: number;
  criado_em: string;
  confianca?: Confianca | null;
  comentario?: string | null;
  autor?: { id: string; nome: string } | null;
}

export async function getKrSnapshots(krIds: string[]): Promise<KrSnapshotDB[]> {
  if (krIds.length === 0) return [];
  const { data, error } = await db("kr_snapshots")
    .select("id, kr_id, valor, criado_em, confianca, comentario, autor:profiles(id, nome)")
    .in("kr_id", krIds)
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return (data ?? []) as KrSnapshotDB[];
}

/** Check-in: grava valor, confiança e comentário numa chamada só (o banco valida a permissão). */
export async function fazerCheckin(input: {
  kr_id: string;
  valor: number;
  confianca: Confianca;
  comentario?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("checkin_kr" as never, {
    p_kr: input.kr_id,
    p_valor: input.valor,
    p_confianca: input.confianca,
    p_comentario: input.comentario ?? null,
  } as never);
  if (error) throw error;
}

export async function podeFazerCheckin(usuarioId: string, okrId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_fazer_checkin" as never, {
    p_usuario: usuarioId,
    p_okr: okrId,
  } as never);
  if (error) return false;
  return data === true;
}

export interface OkrComentarioDB {
  id: string;
  okr_id: string;
  autor_id: string;
  conteudo: string;
  criado_em: string;
  editado_em: string | null;
  autor?: { id: string; nome: string; avatar_url: string | null } | null;
}

export async function getOkrComentarios(okrId: string): Promise<OkrComentarioDB[]> {
  const { data, error } = await db("okr_comentarios")
    .select("id, okr_id, autor_id, conteudo, criado_em, editado_em, autor:profiles(id, nome, avatar_url)")
    .eq("okr_id", okrId)
    .eq("deletado", false)
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function criarOkrComentario(input: {
  okr_id: string;
  conteudo: string;
  mencoes: string[];
  departamentos_mencionados: string[];
}): Promise<OkrComentarioDB> {
  const { data, error } = await db("okr_comentarios")
    .insert(input)
    .select("id, okr_id, autor_id, conteudo, criado_em, editado_em, autor:profiles(id, nome, avatar_url)")
    .single();
  if (error) throw error;
  return data;
}

export async function excluirOkrComentario(id: string): Promise<void> {
  const { error } = await db("okr_comentarios").update({ deletado: true }).eq("id", id);
  if (error) throw error;
}
