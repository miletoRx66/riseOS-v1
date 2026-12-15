/**
 * Links de convite e de recuperação de senha enviados pelo Supabase.
 *
 * O cliente Supabase usa detectSessionInUrl: false (isolamento de sessão por
 * aba), então o app lê os tokens do hash por conta própria.
 */

export const ROTA_DEFINIR_SENHA = "/redefinir-senha";

const TIPOS_DEFINIR_SENHA = new Set(["recovery", "invite"]);

function parametros(hash: string): URLSearchParams {
  return new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
}

/**
 * Rota para onde a aba deve ir antes do roteador montar, ou null para ficar.
 * Convites e recuperações caem na Site URL (raiz) e precisam ir para a tela
 * de definir senha, preservando o hash.
 */
export function redirecionamentoLinkAuth(pathname: string, hash: string): string | null {
  const tipo = parametros(hash).get("type");
  if (!tipo || !TIPOS_DEFINIR_SENHA.has(tipo)) return null;
  if (pathname === ROTA_DEFINIR_SENHA) return null;
  return `${ROTA_DEFINIR_SENHA}${hash}`;
}

export type ResultadoHashAuth =
  | { tipo: "tokens"; accessToken: string; refreshToken: string }
  | { tipo: "erro" }
  | { tipo: "vazio" };

/** Interpreta o hash de um link de autenticação do Supabase. */
export function lerHashAuth(hash: string): ResultadoHashAuth {
  const p = parametros(hash);
  if (p.get("error") || p.get("error_code")) return { tipo: "erro" };
  const accessToken = p.get("access_token");
  const refreshToken = p.get("refresh_token");
  if (accessToken && refreshToken) return { tipo: "tokens", accessToken, refreshToken };
  return { tipo: "vazio" };
}
