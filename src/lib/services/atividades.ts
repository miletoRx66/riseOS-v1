import { supabase } from "../supabase";

/**
 * Histórico de uma tarefa. Os registros são gravados pelo banco
 * (triggers da migration 011) — o app só lê.
 */
export interface AtividadeDB {
  id: string;
  tarefa_id: string;
  tipo: string;
  descricao: string;
  usuario_id: string;
  metadata: Record<string, unknown> | null;
  criado_em: string;
  usuario?: { id: string; nome: string } | null;
}

export async function getAtividades(tarefaId: string): Promise<AtividadeDB[]> {
  const { data, error } = await supabase
    .from("atividades")
    .select("*, usuario:profiles(id, nome)")
    .eq("tarefa_id", tarefaId)
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as unknown as AtividadeDB[];
}
