import { supabase } from "../supabase";
import type { HubLinkBase } from "../hubLinks";

export interface HubLink extends HubLinkBase {
  icone: string;
  cor: string;
}

export type HubLinkInput = Omit<HubLink, "id" | "ordem">;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

const COLUNAS = "id, nome, descricao, url, icone, cor, categoria, departamento_id, ordem";

export async function getHubLinks(): Promise<HubLink[]> {
  const { data, error } = await db("hub_links").select(COLUNAS).order("ordem").order("nome");
  if (error) throw error;
  return data ?? [];
}

export async function criarHubLink(input: HubLinkInput, ordem: number): Promise<HubLink> {
  const { data, error } = await db("hub_links").insert({ ...input, ordem }).select(COLUNAS).single();
  if (error) throw error;
  return data;
}

export async function atualizarHubLink(id: string, input: Partial<HubLinkInput>): Promise<HubLink> {
  const { data, error } = await db("hub_links").update(input).eq("id", id).select(COLUNAS).single();
  if (error) throw error;
  return data;
}

export async function excluirHubLink(id: string): Promise<void> {
  const { error } = await db("hub_links").delete().eq("id", id);
  if (error) throw error;
}

export async function reordenarHubLinks(mudancas: Array<{ id: string; ordem: number }>): Promise<void> {
  const resultados = await Promise.all(
    mudancas.map(({ id, ordem }) => db("hub_links").update({ ordem }).eq("id", id))
  );
  const falha = resultados.find((r: { error: unknown }) => r.error);
  if (falha) throw falha.error;
}
