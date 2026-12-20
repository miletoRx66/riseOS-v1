import { supabase } from "../supabase";
import type { AcaoAuditoria } from "../auditoria";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = (table: string) => (supabase.from as any)(table);

export interface RegistroAuditoria {
  id: number;
  tabela: string;
  registro_id: string;
  acao: AcaoAuditoria;
  usuario_id: string | null;
  departamento_id: string | null;
  resumo: string | null;
  alteracoes: Record<string, unknown> | null;
  criado_em: string;
  usuario?: { id: string; nome: string } | null;
}

export interface FiltrosAuditoria {
  desde: string;          // ISO
  usuario?: string;
  tabela?: string;
  acao?: AcaoAuditoria;
  busca?: string;
  registro?: { tabela: string; id: string };
}

export const POR_PAGINA = 100;

export async function listarAuditoria(f: FiltrosAuditoria, antesDe?: number): Promise<RegistroAuditoria[]> {
  let q = db("auditoria")
    .select("*, usuario:profiles!auditoria_usuario_id_fkey(id,nome)")
    .gte("criado_em", f.desde)
    .order("id", { ascending: false })
    .limit(POR_PAGINA);
  if (antesDe) q = q.lt("id", antesDe);
  if (f.usuario) q = q.eq("usuario_id", f.usuario);
  if (f.tabela) q = q.eq("tabela", f.tabela);
  if (f.acao) q = q.eq("acao", f.acao);
  if (f.registro) q = q.eq("tabela", f.registro.tabela).eq("registro_id", f.registro.id);
  const termo = f.busca?.trim().replace(/[%,()]/g, " ");
  if (termo) q = q.ilike("resumo", `%${termo}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}
