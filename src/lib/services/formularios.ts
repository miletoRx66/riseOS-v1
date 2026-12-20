import { supabase } from "../supabase";
import type { Campo, Respostas, StatusFormulario } from "../formularios";

// Tabelas novas (migration 020) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface FormularioDB {
  id: string;
  departamento_id: string;
  titulo: string;
  descricao: string;
  campos: Campo[];
  status: StatusFormulario;
  publico: boolean;
  pedir_identificacao: boolean;
  avisar_respostas: boolean;
  codigo: string;
  total_respostas: number;
  ultima_resposta_em: string | null;
  criado_por: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface RespostaDB {
  id: string;
  formulario_id: string;
  respostas: Record<string, unknown>;
  origem: "interno" | "publico";
  autor_id: string | null;
  nome: string | null;
  email: string | null;
  criado_em: string;
}

export type DadosFormulario = Pick<
  FormularioDB,
  "departamento_id" | "titulo" | "descricao" | "campos" | "status" | "publico" | "pedir_identificacao" | "avisar_respostas"
>;

export async function listarFormularios(): Promise<FormularioDB[]> {
  const { data, error } = await db("formularios").select("*").order("atualizado_em", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function obterFormulario(id: string): Promise<FormularioDB | null> {
  const { data, error } = await db("formularios").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function criarFormulario(dados: DadosFormulario): Promise<FormularioDB> {
  const { data, error } = await db("formularios").insert(dados).select("*").single();
  if (error) throw error;
  return data;
}

/** Grava sem retorno (mudar de área pode tirar a linha da vista) e relê. */
export async function atualizarFormulario(id: string, dados: Partial<DadosFormulario>): Promise<FormularioDB | null> {
  const { error } = await db("formularios").update(dados).eq("id", id);
  if (error) throw error;
  return obterFormulario(id);
}

export async function excluirFormulario(id: string): Promise<void> {
  const { error, count } = await db("formularios").delete({ count: "exact" }).eq("id", id);
  if (error) throw error;
  if (!count) throw new Error("Você não tem permissão para excluir este formulário.");
}

export async function listarRespostas(formularioId: string): Promise<RespostaDB[]> {
  const { data, error } = await db("formulario_respostas")
    .select("*")
    .eq("formulario_id", formularioId)
    .order("criado_em", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return data ?? [];
}

export async function minhasRespostas(formularioId: string, eu: string): Promise<RespostaDB[]> {
  const { data, error } = await db("formulario_respostas")
    .select("*")
    .eq("formulario_id", formularioId)
    .eq("autor_id", eu)
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function responderFormulario(formularioId: string, respostas: Respostas): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await db("formulario_respostas").insert({
    formulario_id: formularioId,
    respostas,
    autor_id: auth.user?.id,
  });
  if (error) throw error;
}

// ─── Público (sem login) ────────────────────────────────────────────────────

export interface FormularioPublico {
  titulo: string;
  descricao: string;
  campos: Campo[];
  pedir_identificacao: boolean;
  area: string | null;
}

async function erroDaFuncao(error: unknown, padrao: string): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const corpo = await (error as any)?.context?.json?.();
    if (corpo?.erro) return corpo.erro;
  } catch {
    /* usa a mensagem padrão */
  }
  return padrao;
}

export async function abrirFormularioPublico(codigo: string): Promise<FormularioPublico> {
  const { data, error } = await supabase.functions.invoke(`formulario-publico?codigo=${encodeURIComponent(codigo)}`, {
    method: "GET",
  });
  if (error) throw new Error(await erroDaFuncao(error, "Formulário inválido ou encerrado"));
  return data as FormularioPublico;
}

export async function enviarRespostaPublica(dados: {
  codigo: string;
  respostas: Respostas;
  nome?: string;
  email?: string;
  website?: string;
}): Promise<void> {
  const { error } = await supabase.functions.invoke("formulario-publico", { method: "POST", body: dados });
  if (error) throw new Error(await erroDaFuncao(error, "Não foi possível enviar. Tente novamente."));
}

export function mensagemErroFormulario(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (/row-level security/i.test(m)) return "Você não tem permissão para esta ação.";
    return m;
  }
  return "Erro desconhecido";
}
