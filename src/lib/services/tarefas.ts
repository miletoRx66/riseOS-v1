import { supabase } from "../supabase";

export interface TarefaDB {
  id: string;
  titulo: string;
  descricao: string | null;
  departamento_id: string;
  status: string;
  prioridade: string;
  responsavel_id: string | null;
  criado_por: string;
  prazo: string | null;
  tags: string[];
  progresso: number;
  tipo: string | null;
  visibilidade: string;
  deletado: boolean;
  recorrencia_id: string | null;
  concluido_em?: string | null;
  criado_em: string;
  atualizado_em: string;
  etapa_id?: string | null;
  // joins
  etapa?: { id: string; label: string; cor: string } | null;
  responsavel?: { id: string; nome: string; avatar_url: string | null } | null;
  criador?: { id: string; nome: string } | null;
}

export interface NovaTarefaInput {
  titulo: string;
  descricao?: string;
  departamento_id: string;
  status: string;
  prioridade: string;
  responsavel_id?: string;
  prazo?: string;
  tags?: string[];
  tipo?: string;
  visibilidade?: string;
  progresso?: number;
  criado_por: string;
}

export async function getTarefas(filtros?: {
  departamento_id?: string;
  status?: string;
  prioridade?: string;
  visibilidade?: string;
}): Promise<TarefaDB[]> {
  let query = supabase
    .from("tarefas")
    .select(`
      *,
      responsavel:profiles!tarefas_responsavel_id_fkey(id, nome, avatar_url),
      criador:profiles!tarefas_criado_por_fkey(id, nome),
      etapa:status_config!tarefas_etapa_id_fkey(id, label, cor)
    `)
    .eq("deletado", false)
    .order("criado_em", { ascending: false });

  if (filtros?.departamento_id) query = query.eq("departamento_id", filtros.departamento_id);
  if (filtros?.status) query = query.eq("status", filtros.status);
  if (filtros?.prioridade) query = query.eq("prioridade", filtros.prioridade);

  const { data, error } = await query;
  if (error) throw error;
  // A coluna etapa_id ainda não está nos tipos gerados do banco
  return (data ?? []) as unknown as TarefaDB[];
}

export async function getTarefaById(id: string): Promise<TarefaDB | null> {
  const { data, error } = await supabase
    .from("tarefas")
    .select(`
      *,
      responsavel:profiles!tarefas_responsavel_id_fkey(id, nome, avatar_url),
      criador:profiles!tarefas_criado_por_fkey(id, nome),
      etapa:status_config!tarefas_etapa_id_fkey(id, label, cor),
      subtarefas(*, responsavel:profiles(id, nome)),
      comentarios(*, autor:profiles(id, nome, avatar_url)),
      tarefa_links(*)
    `)
    .eq("id", id)
    .eq("deletado", false)
    .single();

  if (error) return null;
  return data as unknown as TarefaDB;
}

export async function criarTarefa(input: NovaTarefaInput): Promise<TarefaDB> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from("tarefas") as any)
    .insert(input)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function atualizarTarefa(
  id: string,
  updates: Partial<NovaTarefaInput>
): Promise<TarefaDB> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from("tarefas") as any)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deletarTarefa(id: string): Promise<void> {
  // Soft delete via RPC: o UPDATE direto é barrado pela RLS de SELECT
  // (que esconde deletadas). A função valida criador/admin. Migration 010.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.rpc as any)("excluir_tarefa", { p_tarefa_id: id });
  if (error) throw error;
}

export async function criarTarefaLinks(
  tarefa_id: string,
  links: Array<{ titulo: string; url: string; tipo: string }>
): Promise<void> {
  if (links.length === 0) return;
  const rows = links.map((l) => ({ tarefa_id, titulo: l.titulo, url: l.url, tipo: l.tipo }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from("tarefa_links") as any).insert(rows);
  if (error) throw error;
}

export async function toggleSubtarefa(id: string, concluida: boolean): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from("subtarefas") as any)
    .update({ concluida })
    .eq("id", id);
  if (error) throw error;
}

export async function criarSubtarefas(
  tarefa_id: string,
  subtarefas: Array<{ titulo: string; responsavel_id?: string; prazo?: string }>,
  ordemInicial = 0
): Promise<void> {
  if (subtarefas.length === 0) return;
  const rows = subtarefas.map((s, i) => ({
    tarefa_id,
    titulo: s.titulo,
    responsavel_id: s.responsavel_id || null,
    prazo: s.prazo || null,
    ordem: ordemInicial + i + 1,
  }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from("subtarefas") as any).insert(rows);
  if (error) throw error;
}

export async function atualizarSubtarefa(
  id: string,
  updates: { responsavel_id?: string | null; prazo?: string | null; titulo?: string },
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from("subtarefas") as any).update(updates).eq("id", id);
  if (error) throw error;
}

export async function excluirSubtarefa(id: string): Promise<void> {
  const { error } = await supabase.from("subtarefas").delete().eq("id", id);
  if (error) throw error;
}

export async function getStatusConfig(departamento_id?: string): Promise<
  { id: string; label: string; cor: string; ordem: number; eh_final: boolean }[]
> {
  const { data, error } = await supabase
    .from("status_config")
    .select("id, label, cor, ordem, eh_final")
    .or(
      departamento_id
        ? `departamento_id.eq.${departamento_id},departamento_id.is.null`
        : "departamento_id.is.null"
    )
    .order("ordem");

  if (error) throw error;
  return data ?? [];
}
