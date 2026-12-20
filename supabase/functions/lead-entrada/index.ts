// =============================================================================
// RiseOS — Edge Function lead-entrada (sem login)
//
// O site da Rise envia cada cadastro (waitlist, newsletter, BATS...) para cá:
//
//   POST /functions/v1/lead-entrada
//   Content-Type: application/json
//   { "chave": "<chave da origem>", "dados": { "nome": "...", "email": "...", ... } }
//
// A chave identifica a ORIGEM (criada em RiseOS › Leads › Origens). Nome,
// e-mail e telefone são reconhecidos pelo nome do campo; o resto fica em
// "dados" e aparece no lead.
//
// Proteções:
//   - só origens do tipo "site" e ativas; chave pode ser trocada a qualquer momento
//   - campo "website" (dentro de dados ou na raiz) preenchido = robô: responde ok e descarta
//   - limite por pessoa (IP com hash) e por origem
//   - máximo de 60 campos e 2.000 caracteres por campo
//   - não devolve nenhum dado interno
// =============================================================================
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.99.3";

const LIMITE_POR_HORA_PESSOA = 20;
const LIMITE_POR_DIA_ORIGEM = 3000;
const MAX_CORPO = 100_000;
const MAX_CAMPOS = 60;

class ErroHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// O site pode chamar direto do navegador: a chave já é a proteção da origem
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function hashIp(req: Request, salt: string): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconhecido";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function limparDados(bruto: unknown): Record<string, string> {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) throw new ErroHttp(400, "\"dados\" precisa ser um objeto");
  const saida: Record<string, string> = {};
  const entradas = Object.entries(bruto as Record<string, unknown>);
  if (entradas.length > MAX_CAMPOS) throw new ErroHttp(400, `Envie no máximo ${MAX_CAMPOS} campos`);
  for (const [k, v] of entradas) {
    const chave = String(k).trim().slice(0, 120);
    if (!chave || v === null || v === undefined) continue;
    const valor = Array.isArray(v) ? v.map(String).join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);
    const t = valor.trim();
    if (t) saida[chave] = t.slice(0, 2000);
  }
  return saida;
}

async function receber(req: Request, admin: SupabaseClient): Promise<{ ok: true }> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new ErroHttp(415, "Use Content-Type: application/json");
  const bruto = await req.text();
  if (bruto.length > MAX_CORPO) throw new ErroHttp(413, "Envio muito grande");
  let corpo: Record<string, unknown>;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    throw new ErroHttp(400, "JSON inválido");
  }

  const chave = String(corpo.chave ?? "");
  if (!/^[A-Za-z0-9]{32,64}$/.test(chave)) throw new ErroHttp(401, "Chave inválida");
  const { data: origem, error: eo } = await admin
    .from("lead_origens")
    .select("id, tipo, ativa")
    .eq("chave", chave)
    .maybeSingle();
  if (eo) throw new ErroHttp(500, "Falha ao validar a chave");
  if (!origem || origem.tipo !== "site" || !origem.ativa) throw new ErroHttp(401, "Chave inválida ou origem desativada");

  const dados = limparDados(corpo.dados);
  // Honeypot
  if (String(corpo.website ?? dados.website ?? "").trim()) return { ok: true };
  delete dados.website;

  const ipHash = await hashIp(req, origem.id);
  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const umDia = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: porPessoa }, { count: porOrigem }] = await Promise.all([
    admin.from("lead_entradas_site").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("criado_em", umaHora),
    admin.from("lead_entradas_site").select("id", { count: "exact", head: true }).eq("origem_id", origem.id).gte("criado_em", umDia),
  ]);
  if ((porPessoa ?? 0) >= LIMITE_POR_HORA_PESSOA) throw new ErroHttp(429, "Muitos envios em pouco tempo. Tente novamente mais tarde.");
  if ((porOrigem ?? 0) >= LIMITE_POR_DIA_ORIGEM) throw new ErroHttp(429, "Limite diário de cadastros atingido.");

  // Nome/e-mail/telefone são reconhecidos no banco (fn_lead_contato), igual à importação
  const { data: contato, error: ec } = await admin.rpc("fn_lead_contato", { p_dados: dados });
  if (ec) throw new ErroHttp(500, "Falha ao ler os dados");
  const c = (Array.isArray(contato) ? contato[0] : contato) ?? {};
  if (!c.nome && !c.email && !c.telefone) throw new ErroHttp(400, "Envie pelo menos nome, e-mail ou telefone");

  const { error } = await admin.from("leads").insert({
    origem_id: origem.id,
    nome: c.nome ?? null,
    email: c.email ?? null,
    telefone: c.telefone ?? null,
    dados,
  });
  if (error) {
    if (error.code === "23514") throw new ErroHttp(400, "Dados inválidos");
    console.error("insert do lead falhou", error.code, error.message);
    throw new ErroHttp(500, "Não foi possível registrar o cadastro");
  }
  await admin.from("lead_entradas_site").insert({ origem_id: origem.id, ip_hash: ipHash });
  return { ok: true };
}

Deno.serve(async (req) => {
  const headers = { ...CORS, "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new ErroHttp(405, "Use POST");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return new Response(JSON.stringify(await receber(req, admin)), { status: 200, headers });
  } catch (e) {
    const status = e instanceof ErroHttp ? e.status : 500;
    const erro = e instanceof ErroHttp ? e.message : "Erro inesperado";
    if (!(e instanceof ErroHttp)) console.error(e);
    return new Response(JSON.stringify({ erro }), { status, headers });
  }
});
