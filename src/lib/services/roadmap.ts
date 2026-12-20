import { supabase } from "../supabase";
import type { Compromisso, Situacao } from "../roadmap";

// Tabela nova (migration 028) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface ItemRoadmap {
  id: string;
  projeto_id: string;
  titulo: string;
  descricao: string | null;
  modulo: string | null;
  trimestre: string | null;
  compromisso: Compromisso;
  situacao: Situacao;
  p0: boolean;
  okr_id: string | null;
  ordem: number;
  criado_em: string;
}

export type ItemInput = Omit<ItemRoadmap, "id" | "criado_em" | "ordem">;

export async function listarItens(): Promise<ItemRoadmap[]> {
  const { data, error } = await db("roadmap_itens").select("*").order("ordem").order("criado_em");
  if (error) throw error;
  return data ?? [];
}

export async function criarItem(i: ItemInput): Promise<void> {
  const { error } = await db("roadmap_itens").insert(i);
  if (error) throw error;
}

export async function atualizarItem(id: string, i: Partial<ItemInput>): Promise<void> {
  const { error } = await db("roadmap_itens").update(i).eq("id", id);
  if (error) throw error;
}

export async function excluirItem(id: string): Promise<void> {
  const { error } = await db("roadmap_itens").delete().eq("id", id);
  if (error) throw error;
}

export function mensagemErroRoadmap(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied/i.test(m)) return "Só a equipe do Produto pode alterar o roadmap.";
  if (/titulo_check/.test(m)) return "Dê um título de 2 a 160 caracteres.";
  return m || "Erro desconhecido";
}
