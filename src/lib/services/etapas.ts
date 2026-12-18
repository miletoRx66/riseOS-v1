import { supabase } from "../supabase";
import type { Etapa, StatusBase } from "../etapas";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

const COLUNAS = "id, departamento_id, label, cor, ordem, status_base";

/** Etapas próprias dos departamentos (os 4 status gerais ficam de fora). */
export async function getEtapas(departamento_id?: string): Promise<Etapa[]> {
  let q = db("status_config").select(COLUNAS).not("departamento_id", "is", null).order("ordem");
  if (departamento_id) q = q.eq("departamento_id", departamento_id);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function criarEtapa(input: {
  departamento_id: string;
  label: string;
  cor: string;
  status_base: StatusBase;
  ordem: number;
}): Promise<Etapa> {
  const { data, error } = await db("status_config")
    .insert({ ...input, eh_final: input.status_base === "concluido" })
    .select(COLUNAS)
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarEtapa(
  id: string,
  input: Partial<{ label: string; cor: string; status_base: StatusBase; ordem: number }>
): Promise<Etapa> {
  const payload: Record<string, unknown> = { ...input };
  if (input.status_base) payload.eh_final = input.status_base === "concluido";
  const { data, error } = await db("status_config").update(payload).eq("id", id).select(COLUNAS).single();
  if (error) throw error;
  return data;
}

export async function excluirEtapa(id: string): Promise<void> {
  const { error } = await db("status_config").delete().eq("id", id);
  if (error) throw error;
}

export async function reordenarEtapas(mudancas: Array<{ id: string; ordem: number }>): Promise<void> {
  const r = await Promise.all(mudancas.map(({ id, ordem }) => db("status_config").update({ ordem }).eq("id", id)));
  const falha = r.find((x: { error: unknown }) => x.error);
  if (falha) throw falha.error;
}

export async function podeGerenciarEtapas(departamento_id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_gerenciar_etapas" as never, { p_departamento: departamento_id } as never);
  if (error) return false;
  return data === true;
}
