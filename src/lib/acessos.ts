/**
 * Tipos de acesso do RiseOS (tabela permissoes) e regras do formulário
 * de usuários. As mesmas regras são validadas no banco.
 */

export const ACESSOS = ["admin", "manager", "member", "viewer"] as const;
export type Acesso = (typeof ACESSOS)[number];

export const ACESSO_CONFIG: Record<Acesso | "nenhum", { label: string; descricao: string; color: string }> = {
  admin:   { label: "Administrador", descricao: "Vê e edita todos os departamentos e gerencia usuários", color: "#4ACEAD" },
  manager: { label: "Gestor",        descricao: "Edita o próprio departamento e vê os demais",          color: "#7C9CFF" },
  member:  { label: "Membro",        descricao: "Edita o próprio departamento e vê os demais",          color: "#F5A524" },
  viewer:  { label: "Leitor",        descricao: "Apenas visualiza",                                     color: "#8A8A8A" },
  nenhum:  { label: "Sem acesso",    descricao: "Ainda sem permissão definida",                         color: "#F87171" },
};

export const STATUS_USUARIO_CONFIG = {
  ativo:            { label: "Ativo",            color: "#4ADE80" },
  convite_pendente: { label: "Convite pendente", color: "#F5A524" },
  desativado:       { label: "Desativado",       color: "#F87171" },
} as const;

export interface FormularioUsuario {
  email?: string;
  nome: string;
  acesso: Acesso;
  departamento_acesso: string | null;
}

/** Erros do formulário por campo; objeto vazio = válido. */
export function validarFormularioUsuario(f: FormularioUsuario, convite: boolean): Record<string, string> {
  const erros: Record<string, string> = {};
  if (convite && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((f.email ?? "").trim())) {
    erros.email = "Informe um e-mail válido";
  }
  if (!f.nome.trim()) erros.nome = "O nome é obrigatório";
  if (f.acesso !== "admin" && !f.departamento_acesso) {
    erros.departamento_acesso = "Escolha o departamento deste acesso";
  }
  return erros;
}
