/**
 * Regras do formulário público de solicitações (sem login).
 * As mesmas regras são validadas de novo na Edge Function ticket-publico.
 */

export const TIPOS_SOLICITACAO = {
  bug:         { label: "Erro no sistema",       ajuda: "Algo não funciona como deveria" },
  incidente:   { label: "Sistema fora do ar",    ajuda: "Não consigo acessar ou usar" },
  solicitacao: { label: "Pedido",                ajuda: "Preciso de um acesso, ajuste ou informação" },
  melhoria:    { label: "Sugestão de melhoria",  ajuda: "Uma ideia para facilitar o trabalho" },
} as const;
export type TipoSolicitacao = keyof typeof TIPOS_SOLICITACAO;

export const URGENCIAS = {
  baixa: { label: "Pode esperar" },
  media: { label: "Atrapalha o trabalho" },
  alta:  { label: "Impede o trabalho" },
} as const;
export type Urgencia = keyof typeof URGENCIAS;

export const MAX_ARQUIVOS = 3;
export const MAX_BYTES = 5 * 1024 * 1024;
export const MIME_ACEITOS = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];

export interface DadosSolicitacao {
  nome: string;
  email: string;
  titulo: string;
  descricao: string;
}

export function validarSolicitacao(d: DadosSolicitacao): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.nome.trim().length < 2) e.nome = "Informe seu nome";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = "Informe um e-mail válido para retorno";
  if (d.titulo.trim().length < 3) e.titulo = "Resuma o problema em poucas palavras";
  if (d.titulo.trim().length > 200) e.titulo = "Use no máximo 200 caracteres";
  if (d.descricao.trim().length < 10) e.descricao = "Conte o que aconteceu (pelo menos 10 caracteres)";
  if (d.descricao.trim().length > 5000) e.descricao = "Use no máximo 5.000 caracteres";
  return e;
}

/** Erro do arquivo, ou null se aceito. */
export function validarArquivo(a: { name: string; type: string; size: number }): string | null {
  if (!MIME_ACEITOS.includes(a.type)) return `${a.name}: use imagem (PNG, JPG, WEBP, GIF) ou PDF`;
  if (a.size > MAX_BYTES) return `${a.name}: o limite é 5 MB por arquivo`;
  return null;
}

const ALFABETO_CODIGO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Código secreto do link (24 caracteres, ~143 bits). */
export function gerarCodigoLink(aleatorio: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  // Rejeição de valores ≥ 248 (múltiplo de 62) evita viés de módulo
  let codigo = "";
  while (codigo.length < 24) {
    for (const b of aleatorio(32)) {
      if (b < 248 && codigo.length < 24) codigo += ALFABETO_CODIGO[b % 62];
    }
  }
  return codigo;
}

export function urlDoLink(codigo: string, origem = window.location.origin): string {
  return `${origem}/solicitacao/${codigo}`;
}
