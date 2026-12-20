import { supabase } from "../supabase";
import type { StatusRelease } from "../releases";

// Tabelas novas (migration 025) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface ProjetoDB {
  id: string;
  departamento_id: string;
  nome: string;
  descricao: string | null;
  cor: string;
  ordem: number;
  ativo: boolean;
}

export interface ReleaseDB {
  id: string;
  departamento_id: string;
  projeto_id: string;
  versao: string | null;
  nome: string;
  modulo: string | null;
  descricao: string | null;
  p0: boolean;
  okr_id: string | null;
  inicio: string | null;
  entrega_prevista: string;
  entrega_real: string | null;
  status: StatusRelease;
  /** ID da release no Hous3 Track (importação). Migration 026. */
  id_externo: string | null;
  criado_em: string;
  atualizado_em: string;
  okr?: { id: string; titulo: string } | null;
}

export type ReleaseInput = Pick<
  ReleaseDB,
  "projeto_id" | "versao" | "nome" | "modulo" | "descricao" | "p0" | "okr_id" | "inicio" | "entrega_prevista" | "entrega_real" | "status"
>;
export type ProjetoInput = Pick<ProjetoDB, "nome" | "descricao" | "cor" | "ativo">;

export async function listarProjetos(departamento: string): Promise<ProjetoDB[]> {
  const { data, error } = await db("departamento_projetos")
    .select("*")
    .eq("departamento_id", departamento)
    .order("ordem")
    .order("nome");
  if (error) throw error;
  return data ?? [];
}

export async function criarProjeto(departamento: string, p: ProjetoInput, ordem: number): Promise<void> {
  const { error } = await db("departamento_projetos").insert({ ...p, departamento_id: departamento, ordem });
  if (error) throw error;
}

export async function atualizarProjeto(id: string, p: Partial<ProjetoInput>): Promise<void> {
  const { error } = await db("departamento_projetos").update(p).eq("id", id);
  if (error) throw error;
}

export async function listarReleases(departamento: string): Promise<ReleaseDB[]> {
  const { data, error } = await db("departamento_releases")
    .select("*, okr:okrs(id, titulo)")
    .eq("departamento_id", departamento)
    .order("entrega_prevista", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function criarRelease(departamento: string, r: ReleaseInput): Promise<void> {
  const { error } = await db("departamento_releases").insert({ ...r, departamento_id: departamento });
  if (error) throw error;
}

export async function atualizarRelease(id: string, r: ReleaseInput): Promise<void> {
  const { error } = await db("departamento_releases").update(r).eq("id", id);
  if (error) throw error;
}

export async function excluirRelease(id: string): Promise<void> {
  const { error } = await db("departamento_releases").delete().eq("id", id);
  if (error) throw error;
}

export function mensagemErroRelease(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied/i.test(m)) return "Só a equipe do departamento pode fazer essa alteração.";
  if (/releases_versao_uk/.test(m)) return "Já existe uma release com esse número neste projeto.";
  if (/releases_id_externo_uk/.test(m)) return "Essa release do Track já foi importada.";
  if (/releases_status_check/.test(m)) return "Rode a migration 026 para aceitar releases canceladas.";
  if (/projetos_nome_uk/.test(m)) return "Já existe um projeto com esse nome.";
  if (/datas_check/.test(m)) return "O início precisa ser antes da entrega prevista.";
  if (/real_check/.test(m)) return "A entrega real não pode ser antes do início.";
  if (/entregue_check/.test(m)) return "Release entregue precisa da data de entrega real (e só ela tem essa data).";
  if (/releases_nome_check/.test(m)) return "Dê um nome de 2 a 160 caracteres.";
  if (/projetos_nome_check/.test(m)) return "O nome do projeto precisa ter de 2 a 80 caracteres.";
  return m || "Erro desconhecido";
}

/** Cria vários projetos de uma vez e devolve os criados. */
export async function criarProjetos(departamento: string, novos: { nome: string; cor: string; ordem: number }[]): Promise<ProjetoDB[]> {
  if (!novos.length) return [];
  const { data, error } = await db("departamento_projetos")
    .insert(novos.map((p) => ({ ...p, departamento_id: departamento })))
    .select("*");
  if (error) throw error;
  return data ?? [];
}

/** Insere releases em lotes de 200. */
export async function criarReleasesEmLote(departamento: string, linhas: (ReleaseInput & { id_externo?: string | null })[]): Promise<void> {
  for (let i = 0; i < linhas.length; i += 200) {
    const { error } = await db("departamento_releases")
      .insert(linhas.slice(i, i + 200).map((r) => ({ ...r, departamento_id: departamento })));
    if (error) throw error;
  }
}

/** Atualiza só os campos vindos da importação (mantém OKR e o resto). */
export async function atualizarReleaseImportada(id: string, r: Partial<ReleaseInput> & { id_externo?: string | null }): Promise<void> {
  const { error } = await db("departamento_releases").update(r).eq("id", id);
  if (error) throw error;
}
