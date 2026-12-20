import { supabase } from "../supabase";
import type { Gravidade, Regime, Situacao, StatusAusencia, TipoAusencia, TipoRegistro } from "../rh";

// Tabelas novas (migration 029) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

export interface Colaborador {
  id: string;
  nome: string;
  email: string | null;
  usuario_id: string | null;
  cargo: string | null;
  departamento_id: string | null;
  gestor_id: string | null;
  regime: Regime;
  admissao: string | null;
  desligamento: string | null;
  situacao: Situacao;
  observacoes: string | null;
}
export type ColaboradorInput = Omit<Colaborador, "id">;

export interface Ausencia {
  id: string;
  usuario_id: string | null;
  colaborador_id: string | null;
  tipo: TipoAusencia;
  inicio: string;
  fim: string;
  observacao: string | null;
  status: StatusAusencia;
  motivo_recusa: string | null;
  decidido_em: string | null;
  criado_em: string;
  usuario?: { id: string; nome: string } | null;
  decisor?: { id: string; nome: string } | null;
}

export interface RegistroRH {
  id: string;
  colaborador_id: string;
  tipo: TipoRegistro;
  categoria: string | null;
  gravidade: Gravidade | null;
  data: string;
  descricao: string;
  criado_em: string;
  autor?: { id: string; nome: string } | null;
}

const SEL_AUS = "*, usuario:profiles!rh_ausencias_usuario_id_fkey(id,nome), decisor:profiles!rh_ausencias_decidido_por_fkey(id,nome)";

// ---- Colaboradores (só admins) ----
export async function listarColaboradores(): Promise<Colaborador[]> {
  const { data, error } = await db("rh_colaboradores").select("*").order("nome");
  if (error) throw error;
  return data ?? [];
}
export async function salvarColaborador(id: string | undefined, c: ColaboradorInput): Promise<void> {
  const q = id ? db("rh_colaboradores").update(c).eq("id", id) : db("rh_colaboradores").insert(c);
  const { error } = await q;
  if (error) throw error;
}
export async function importarUsuarios(): Promise<number> {
  const { data, error } = await rpc("rh_importar_usuarios");
  if (error) throw error;
  return (data as number) ?? 0;
}

// ---- Ausências ----
export async function listarAusencias(): Promise<Ausencia[]> {
  const { data, error } = await db("rh_ausencias").select(SEL_AUS).order("inicio", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function minhasAusencias(usuario: string): Promise<Ausencia[]> {
  const { data, error } = await db("rh_ausencias").select(SEL_AUS).eq("usuario_id", usuario).order("inicio", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function pedirAusencia(a: { tipo: TipoAusencia; inicio: string; fim: string; observacao: string | null }): Promise<void> {
  const { error } = await db("rh_ausencias").insert(a);
  if (error) throw error;
}
/** Admin lança direto para um colaborador (já aprovada). */
export async function lancarAusencia(a: { colaborador_id: string; tipo: TipoAusencia; inicio: string; fim: string; observacao: string | null }): Promise<void> {
  const { error } = await db("rh_ausencias").insert({ ...a, status: "aprovada" });
  if (error) throw error;
}
export async function decidirAusencia(id: string, status: StatusAusencia, motivo_recusa?: string): Promise<void> {
  const { error } = await db("rh_ausencias").update({ status, motivo_recusa: motivo_recusa ?? null }).eq("id", id);
  if (error) throw error;
}

// ---- Log de RH (só admins; imutável) ----
export async function listarRegistros(): Promise<RegistroRH[]> {
  const { data, error } = await db("rh_registros")
    .select("*, autor:profiles!rh_registros_autor_id_fkey(id,nome)")
    .order("data", { ascending: false }).order("criado_em", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function registrar(r: { colaborador_id: string; tipo: TipoRegistro; categoria: string | null; gravidade: Gravidade | null; data: string; descricao: string }): Promise<void> {
  const { error } = await db("rh_registros").insert(r);
  if (error) throw error;
}

export function mensagemErroRH(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied|Só admins/i.test(m)) return "Só admins podem fazer isso.";
  if (/rh_colab_deslig_check/.test(m)) return "Desligado precisa da data de desligamento (e só desligado tem essa data).";
  if (/rh_colab_datas_check/.test(m)) return "O desligamento não pode ser antes da admissão.";
  if (/usuario_id_key|duplicate key/.test(m)) return "Esse usuário do RiseOS já está ligado a outra ficha.";
  if (/rh_aus_datas_check/.test(m)) return "O fim precisa ser no mesmo dia ou depois do início (máximo de 1 ano).";
  if (/rh_aus_recusa_check/.test(m)) return "Informe o motivo da recusa.";
  if (/foreign key|violates foreign/i.test(m)) return "Essa ficha tem ausências ou registros: marque como desligado em vez de apagar.";
  return m || "Erro desconhecido";
}
