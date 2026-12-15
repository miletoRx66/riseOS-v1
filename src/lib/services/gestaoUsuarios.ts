import { supabase } from "../supabase";
import type { Acesso } from "../acessos";

/**
 * Gestão de usuários (somente administradores).
 * Leitura e alteração de acesso: funções do banco (migration 012).
 * Convite e desativação de conta: Edge Function admin-usuarios.
 */

export type StatusUsuario = "ativo" | "convite_pendente" | "desativado";

export interface UsuarioGestao {
  id: string;
  nome: string;
  email: string;
  cargo: string | null;
  departamento_id: string | null;
  acesso: Acesso | "nenhum";
  departamento_acesso: string | null;
  status: StatusUsuario;
  ultimo_acesso: string | null;
  criado_em: string;
}

export interface DadosAcesso {
  nome: string;
  cargo: string;
  departamento_id: string | null;
  acesso: Acesso;
  departamento_acesso: string | null;
}

// supabase.rpc depende do `this` do cliente: chamar sempre como método.
// (Guardar `supabase.rpc` numa variável perde o vínculo e quebra com
// "Cannot read properties of undefined (reading 'rest')".)
const rpc = (fn: string, args?: Record<string, unknown>) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (supabase as any).rpc(fn, args);

export async function listarUsuarios(): Promise<UsuarioGestao[]> {
  const { data, error } = await rpc("listar_usuarios");
  if (error) throw new Error(error.message);
  return (data ?? []) as UsuarioGestao[];
}

export async function definirAcesso(usuarioId: string, dados: DadosAcesso): Promise<void> {
  const { error } = await rpc("definir_acesso_usuario", {
    p_usuario_id: usuarioId,
    p_nome: dados.nome,
    p_cargo: dados.cargo,
    p_departamento_id: dados.departamento_id,
    p_acesso: dados.acesso,
    p_departamento_acesso: dados.acesso === "admin" ? null : dados.departamento_acesso,
  });
  if (error) throw new Error(error.message);
}

async function chamarFuncao<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-usuarios", { body });
  if (error) {
    // A função responde { erro: "mensagem" } com status 4xx/5xx
    let mensagem = "Não foi possível concluir a operação.";
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const corpo = await (error as any).context?.json?.();
      if (corpo?.erro) mensagem = corpo.erro;
    } catch {
      /* mantém a mensagem padrão */
    }
    throw new Error(mensagem);
  }
  return data as T;
}

export function convidarUsuario(email: string, dados: DadosAcesso): Promise<{ id: string }> {
  return chamarFuncao({ acao: "convidar", email, ...dados });
}

export function reenviarConvite(usuarioId: string): Promise<{ ok: true }> {
  return chamarFuncao({ acao: "reenviar_convite", usuario_id: usuarioId });
}

export function desativarUsuario(usuarioId: string): Promise<{ ok: true }> {
  return chamarFuncao({ acao: "desativar", usuario_id: usuarioId });
}

export function reativarUsuario(usuarioId: string): Promise<{ ok: true }> {
  return chamarFuncao({ acao: "reativar", usuario_id: usuarioId });
}
