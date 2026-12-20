import { supabase } from "../supabase";

export type TipoLixeira = "tarefa" | "okr" | "documento" | "ticket" | "parceiro";

export interface ItemLixeira {
  tipo: TipoLixeira;
  id: string;
  titulo: string;
  departamento_id: string | null;
  deletado_em: string | null;
  deletado_por: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

export async function listarLixeira(): Promise<ItemLixeira[]> {
  const { data, error } = await rpc("lixeira_listar");
  if (error) throw error;
  return data ?? [];
}

export async function moverParaLixeira(tipo: TipoLixeira, id: string): Promise<void> {
  const { error } = await rpc("mover_para_lixeira", { p_tipo: tipo, p_id: id });
  if (error) throw error;
}

export async function restaurarDaLixeira(tipo: TipoLixeira, id: string): Promise<void> {
  const { error } = await rpc("restaurar_da_lixeira", { p_tipo: tipo, p_id: id });
  if (error) throw error;
}

export const TIPOS_LIXEIRA: Record<TipoLixeira, { rotulo: string }> = {
  tarefa: { rotulo: "Tarefa" },
  okr: { rotulo: "OKR" },
  documento: { rotulo: "Documento" },
  ticket: { rotulo: "Ticket" },
  parceiro: { rotulo: "Parceiro" },
};
