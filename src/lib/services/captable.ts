import { supabase } from "../supabase";
import type { Frequencia, TipoMovimento, TipoTitular } from "../captable";

// Tabelas novas (migration 032) ainda fora dos tipos gerados
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

export interface SituacaoAcesso { acesso: boolean; admin: boolean; lista_vazia: boolean }
export interface ConfigCT { empresa: string; valuation: number; cotacao_usd: number; btc_usd: number; atualizado_em: string }
export interface Titular { id: string; nome: string; tipo: TipoTitular; papel: string | null; email: string | null; observacao: string | null; ativo: boolean }
export interface Movimento {
  id: number; socio_id: string; data: string; tipo: TipoMovimento; cotas: number; valor: number | null;
  rodada_id: string | null; vesting_id: string | null; transferencia_id: string | null; descricao: string | null; criado_em: string;
  autor?: { id: string; nome: string } | null;
}
export interface Rodada {
  id: string; nome: string; data: string; pre_money: number; valor_captado: number; preco_cota: number;
  cotas_antes: number; cotas_emitidas: number; observacao: string | null;
}
export interface PlanoVesting {
  id: string; socio_id: string; nome: string; cotas_outorgadas: number; data_outorga: string; inicio: string;
  meses_total: number; cliff_meses: number; frequencia: Frequencia; cotas_exercidas: number;
  status: "ativo" | "cancelado" | "concluido"; observacao: string | null;
}

const num = <T extends object>(o: T, campos: (keyof T)[]): T => {
  const c = { ...o };
  for (const k of campos) if (c[k] !== null && c[k] !== undefined) (c[k] as unknown) = Number(c[k]);
  return c;
};

export async function situacaoAcesso(): Promise<SituacaoAcesso> {
  const { data, error } = await rpc("captable_situacao_acesso");
  if (error) throw error;
  return data as SituacaoAcesso;
}
export async function autorizar(usuario: string): Promise<void> {
  const { error } = await rpc("captable_autorizar", { p_usuario: usuario });
  if (error) throw error;
}
export async function removerAcesso(usuario: string): Promise<void> {
  const { error } = await rpc("captable_remover_acesso", { p_usuario: usuario });
  if (error) throw error;
}
export async function listarAcesso(): Promise<{ usuario_id: string; usuario?: { nome: string } | null }[]> {
  const { data, error } = await db("captable_acesso").select("usuario_id, usuario:profiles!captable_acesso_usuario_id_fkey(nome)");
  if (error) throw error;
  return data ?? [];
}

export async function carregarTudo() {
  const [c, t, m, r, v] = await Promise.all([
    db("captable_config").select("*").eq("id", 1).maybeSingle(),
    db("captable_socios").select("*").order("nome"),
    db("captable_movimentos").select("*, autor:profiles!captable_movimentos_criado_por_fkey(id,nome)").order("data").order("id"),
    db("captable_rodadas").select("*").order("data"),
    db("captable_vesting").select("*").order("data_outorga"),
  ]);
  for (const x of [c, t, m, r, v]) if (x.error) throw x.error;
  return {
    config: c.data ? num(c.data as ConfigCT, ["valuation", "cotacao_usd", "btc_usd"]) : null,
    titulares: (t.data ?? []) as Titular[],
    movimentos: ((m.data ?? []) as Movimento[]).map((x) => num(x, ["cotas", "valor"])),
    rodadas: ((r.data ?? []) as Rodada[]).map((x) => num(x, ["pre_money", "valor_captado", "preco_cota", "cotas_antes", "cotas_emitidas"])),
    planos: ((v.data ?? []) as PlanoVesting[]).map((x) => num(x, ["cotas_outorgadas", "cotas_exercidas"])),
  };
}

export async function salvarConfig(c: Partial<Pick<ConfigCT, "empresa" | "valuation" | "cotacao_usd" | "btc_usd">>): Promise<void> {
  const { error } = await db("captable_config").update(c).eq("id", 1);
  if (error) throw error;
}
export async function salvarTitular(id: string | undefined, t: Omit<Titular, "id">): Promise<string> {
  if (id) {
    const { error } = await db("captable_socios").update(t).eq("id", id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await db("captable_socios").insert(t).select("id").single();
  if (error) throw error;
  return data.id;
}
export async function lancar(m: { socio_id: string; data: string; tipo: "emissao" | "ajuste" | "cancelamento"; cotas: number; valor: number | null; descricao: string | null }): Promise<void> {
  const { error } = await db("captable_movimentos").insert(m);
  if (error) throw error;
}
export async function transferir(p: { de: string; para: string; cotas: number; data: string; valor: number | null; descricao: string | null }): Promise<void> {
  const { error } = await rpc("captable_transferir", {
    p_de: p.de, p_para: p.para, p_cotas: p.cotas, p_data: p.data, p_valor: p.valor, p_descricao: p.descricao,
  });
  if (error) throw error;
}
export async function registrarRodada(p: { nome: string; data: string; pre_money: number; alocacoes: { socio_id: string; valor: number }[]; observacao: string | null; atualizar_valuation: boolean }): Promise<void> {
  const { error } = await rpc("captable_registrar_rodada", {
    p_nome: p.nome, p_data: p.data, p_pre_money: p.pre_money, p_alocacoes: p.alocacoes,
    p_observacao: p.observacao, p_atualizar_valuation: p.atualizar_valuation,
  });
  if (error) throw error;
}
export async function salvarPlano(id: string | undefined, p: Omit<PlanoVesting, "id" | "cotas_exercidas" | "status"> & { status?: PlanoVesting["status"] }): Promise<void> {
  const q = id ? db("captable_vesting").update(p).eq("id", id) : db("captable_vesting").insert(p);
  const { error } = await q;
  if (error) throw error;
}
export async function cancelarPlano(id: string): Promise<void> {
  const { error } = await db("captable_vesting").update({ status: "cancelado" }).eq("id", id);
  if (error) throw error;
}
export async function exercer(plano: string, cotas: number, data: string): Promise<void> {
  const { error } = await rpc("captable_exercer", { p_vesting: plano, p_cotas: cotas, p_data: data });
  if (error) throw error;
}
export async function importar(linhas: Record<string, string>[]): Promise<{ titulares: number; movimentos: number }> {
  const { data, error } = await rpc("captable_importar", { p_linhas: linhas });
  if (error) throw error;
  const r = Array.isArray(data) ? data[0] : data;
  return { titulares: r?.titulares ?? 0, movimentos: r?.movimentos ?? 0 };
}

export function mensagemErroCT(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied|Sem acesso/i.test(m)) return "Você não tem acesso à Cap Table.";
  if (/captable_socios_nome_uk/.test(m)) return "Já existe um titular com esse nome.";
  if (/saldo negativo/.test(m)) return "O titular ficaria com saldo negativo de cotas.";
  return m || "Erro desconhecido";
}
