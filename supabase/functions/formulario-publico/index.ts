// =============================================================================
// RiseOS — Edge Function formulario-publico (sem login)
//
// GET  ?codigo=XYZ → { titulo, descricao, campos, pedir_identificacao, area }
//                    se o formulário estiver aberto e com link público ligado
// POST JSON        → { codigo, respostas, nome?, email?, website? } grava a resposta
//
// Proteções:
//   - só formulários abertos e com link público ligado
//   - campo "website" escondido: se vier preenchido, é robô (responde ok e descarta)
//   - limite por pessoa (IP com hash, sem guardar o IP) e por formulário
//   - validação das respostas é feita no banco (migration 020), a mesma do app
//   - não devolve nenhum dado interno além da estrutura do formulário
// =============================================================================
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.99.3";

const ORIGENS_PERMITIDAS = [
  "https://rise-os-v1.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
];
// Prévias deste projeto na Vercel
const PREVIA = /^https:\/\/rise-os-v1-[a-z0-9-]+-mileto-9274s-projects\.vercel\.app$/;

const LIMITE_POR_HORA_PESSOA = 10;
const LIMITE_POR_DIA_FORMULARIO = 500;
const MAX_CORPO = 200_000;

class ErroHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function cors(origem: string | null): Record<string, string> {
  const permitida = origem && (ORIGENS_PERMITIDAS.includes(origem) || PREVIA.test(origem)) ? origem : ORIGENS_PERMITIDAS[0];
  return {
    "Access-Control-Allow-Origin": permitida,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

async function hashIp(req: Request, salt: string): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconhecido";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function buscarFormulario(admin: SupabaseClient, codigo: string) {
  if (!/^[A-Za-z0-9]{24,64}$/.test(codigo)) throw new ErroHttp(404, "Formulário inválido ou encerrado");
  const { data, error } = await admin
    .from("formularios")
    .select("id, titulo, descricao, campos, pedir_identificacao, status, publico, departamento:departamentos(nome)")
    .eq("codigo", codigo)
    .maybeSingle();
  if (error) throw new ErroHttp(500, "Falha ao abrir o formulário");
  if (!data || !data.publico || data.status !== "aberto") throw new ErroHttp(404, "Formulário inválido ou encerrado");
  return data;
}

async function verificarLimites(admin: SupabaseClient, formularioId: string, ipHash: string) {
  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const umDia = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: porPessoa }, { count: porFormulario }] = await Promise.all([
    admin.from("formularios_envios_publicos").select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash).gte("criado_em", umaHora),
    admin.from("formularios_envios_publicos").select("id", { count: "exact", head: true })
      .eq("formulario_id", formularioId).gte("criado_em", umDia),
  ]);
  if ((porPessoa ?? 0) >= LIMITE_POR_HORA_PESSOA) {
    throw new ErroHttp(429, "Você enviou muitas respostas em pouco tempo. Tente novamente em uma hora.");
  }
  if ((porFormulario ?? 0) >= LIMITE_POR_DIA_FORMULARIO) {
    throw new ErroHttp(429, "Este formulário atingiu o limite diário de respostas. Tente novamente amanhã.");
  }
}

async function responder(req: Request, admin: SupabaseClient): Promise<{ ok: true }> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new ErroHttp(415, "Formato de envio inválido");
  const bruto = await req.text();
  if (bruto.length > MAX_CORPO) throw new ErroHttp(413, "Envio muito grande");
  let corpo: Record<string, unknown>;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    throw new ErroHttp(400, "Formato de envio inválido");
  }

  const frm = await buscarFormulario(admin, String(corpo.codigo ?? ""));

  // Honeypot: finge sucesso e descarta
  if (String(corpo.website ?? "").trim()) return { ok: true };

  const respostas = corpo.respostas;
  if (!respostas || typeof respostas !== "object" || Array.isArray(respostas)) throw new ErroHttp(400, "Respostas inválidas");
  const nome = typeof corpo.nome === "string" ? corpo.nome.trim().slice(0, 120) : "";
  const email = typeof corpo.email === "string" ? corpo.email.trim().toLowerCase().slice(0, 200) : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroHttp(400, "E-mail inválido");

  const ipHash = await hashIp(req, frm.id);
  await verificarLimites(admin, frm.id, ipHash);

  const { error } = await admin.from("formulario_respostas").insert({
    formulario_id: frm.id,
    respostas,
    nome: nome || null,
    email: email || null,
  });
  if (error) {
    // Regras do banco (campo obrigatório, opção inválida...) já vêm em português
    if (error.code === "23514" || error.code === "42501") throw new ErroHttp(400, error.message);
    console.error("insert da resposta falhou", error.code, error.message);
    throw new ErroHttp(500, "Não foi possível registrar a resposta");
  }

  await admin.from("formularios_envios_publicos").insert({ formulario_id: frm.id, ip_hash: ipHash });
  return { ok: true };
}

Deno.serve(async (req) => {
  const origem = req.headers.get("Origin");
  const headers = { ...cors(origem), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origem) });

  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (req.method === "GET") {
      const frm = await buscarFormulario(admin, new URL(req.url).searchParams.get("codigo") ?? "");
      const area = (frm.departamento as unknown as { nome?: string } | null)?.nome ?? null;
      return new Response(
        JSON.stringify({
          titulo: frm.titulo,
          descricao: frm.descricao,
          campos: frm.campos,
          pedir_identificacao: frm.pedir_identificacao,
          area,
        }),
        { status: 200, headers },
      );
    }
    if (req.method === "POST") {
      return new Response(JSON.stringify(await responder(req, admin)), { status: 200, headers });
    }
    throw new ErroHttp(405, "Método não permitido");
  } catch (e) {
    const status = e instanceof ErroHttp ? e.status : 500;
    const erro = e instanceof ErroHttp ? e.message : "Erro inesperado. Tente novamente.";
    if (!(e instanceof ErroHttp)) console.error(e);
    return new Response(JSON.stringify({ erro }), { status, headers });
  }
});
