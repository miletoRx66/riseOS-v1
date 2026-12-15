// =============================================================================
// RiseOS — Edge Function ticket-publico (sem login)
//
// GET  ?codigo=XYZ  → { nome } se o link estiver ativo (para o cabeçalho do formulário)
// POST multipart    → cria o ticket e devolve { protocolo }
//
// Proteções:
//   - só aceita links ativos (o admin pode desativar a qualquer momento)
//   - campo "website" escondido: se vier preenchido, é robô (responde ok e descarta)
//   - limite por pessoa (IP com hash, sem guardar o IP) e por link
//   - tamanho de texto, quantidade, tamanho e tipo de arquivo validados
//   - não devolve nenhum dado interno; o público só grava
// =============================================================================
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.99.3";

const ORIGENS_PERMITIDAS = [
  "https://rise-os-v1.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
];

const TIPOS = ["bug", "incidente", "solicitacao", "melhoria"] as const;
const URGENCIAS = ["baixa", "media", "alta"] as const;
const MIME_PERMITIDOS = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"]);
const MAX_ARQUIVOS = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const LIMITE_POR_HORA_PESSOA = 5;
const LIMITE_POR_DIA_LINK = 100;
const ALFABETO_PROTOCOLO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O/1/I

class ErroHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function cors(origem: string | null): Record<string, string> {
  const permitida = origem && ORIGENS_PERMITIDAS.includes(origem) ? origem : ORIGENS_PERMITIDAS[0];
  return {
    "Access-Control-Allow-Origin": permitida,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

function texto(form: FormData, campo: string, min: number, max: number, rotulo: string): string {
  const v = String(form.get(campo) ?? "").trim();
  if (v.length < min) throw new ErroHttp(400, min <= 1 ? `${rotulo} é obrigatório` : `${rotulo} precisa ter pelo menos ${min} caracteres`);
  if (v.length > max) throw new ErroHttp(400, `${rotulo} pode ter no máximo ${max} caracteres`);
  return v;
}

function gerarProtocolo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "T-" + Array.from(bytes, (b) => ALFABETO_PROTOCOLO[b % ALFABETO_PROTOCOLO.length]).join("");
}

async function hashIp(req: Request, salt: string): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconhecido";
  const dados = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", dados);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function nomeSeguro(nome: string): string {
  const limpo = nome.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").slice(-80);
  return limpo || "arquivo";
}

async function buscarLink(admin: SupabaseClient, codigo: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(codigo)) throw new ErroHttp(404, "Link inválido ou desativado");
  const { data, error } = await admin
    .from("tickets_links_publicos")
    .select("id, nome, departamento_id, ativo, total_envios")
    .eq("codigo", codigo)
    .maybeSingle();
  if (error) throw new ErroHttp(500, "Falha ao validar o link");
  if (!data || !data.ativo) throw new ErroHttp(404, "Link inválido ou desativado");
  return data;
}

async function verificarLimites(admin: SupabaseClient, linkId: string, ipHash: string) {
  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const umDia = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: porPessoa }, { count: porLink }] = await Promise.all([
    admin.from("tickets_envios_publicos").select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash).gte("criado_em", umaHora),
    admin.from("tickets_envios_publicos").select("id", { count: "exact", head: true })
      .eq("link_id", linkId).gte("criado_em", umDia),
  ]);
  if ((porPessoa ?? 0) >= LIMITE_POR_HORA_PESSOA) {
    throw new ErroHttp(429, "Você enviou muitas solicitações em pouco tempo. Tente novamente em uma hora.");
  }
  if ((porLink ?? 0) >= LIMITE_POR_DIA_LINK) {
    throw new ErroHttp(429, "Este link atingiu o limite diário de solicitações. Tente novamente amanhã.");
  }
}

async function criarSolicitacao(req: Request, admin: SupabaseClient): Promise<{ protocolo: string }> {
  const tipoConteudo = req.headers.get("content-type") ?? "";
  if (!tipoConteudo.includes("multipart/form-data")) throw new ErroHttp(415, "Formato de envio inválido");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_ARQUIVOS * MAX_BYTES + 200_000) {
    throw new ErroHttp(413, "Envio muito grande");
  }

  const form = await req.formData();
  const link = await buscarLink(admin, String(form.get("codigo") ?? ""));

  // Honeypot: robôs preenchem campos escondidos. Finge sucesso e descarta.
  if (String(form.get("website") ?? "").trim()) return { protocolo: gerarProtocolo() };

  const nome = texto(form, "nome", 2, 120, "Seu nome");
  const email = texto(form, "email", 5, 200, "Seu e-mail").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroHttp(400, "E-mail inválido");
  const titulo = texto(form, "titulo", 3, 200, "O título");
  const descricao = texto(form, "descricao", 10, 5000, "A descrição");
  const tipo = String(form.get("tipo") ?? "bug");
  const urgencia = String(form.get("urgencia") ?? "media");
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) throw new ErroHttp(400, "Tipo inválido");
  if (!URGENCIAS.includes(urgencia as (typeof URGENCIAS)[number])) throw new ErroHttp(400, "Urgência inválida");

  const arquivos = form.getAll("arquivos").filter((a): a is File => a instanceof File && a.size > 0);
  if (arquivos.length > MAX_ARQUIVOS) throw new ErroHttp(400, `Envie no máximo ${MAX_ARQUIVOS} arquivos`);
  for (const a of arquivos) {
    if (!MIME_PERMITIDOS.has(a.type)) throw new ErroHttp(400, `Tipo de arquivo não aceito: ${a.name}. Use imagem (PNG, JPG, WEBP, GIF) ou PDF.`);
    if (a.size > MAX_BYTES) throw new ErroHttp(400, `O arquivo ${a.name} passa de 5 MB`);
  }

  const ipHash = await hashIp(req, link.id);
  await verificarLimites(admin, link.id, ipHash);

  let ticketId = "";
  let protocolo = "";
  for (let tentativa = 0; tentativa < 3 && !ticketId; tentativa++) {
    protocolo = gerarProtocolo();
    const { data, error } = await admin
      .from("tickets")
      .insert({
        titulo,
        descricao,
        tipo,
        prioridade: urgencia,
        status: "aberto",
        departamento_id: link.departamento_id,
        reportado_por: null,
        origem: "publico",
        solicitante_nome: nome,
        solicitante_email: email,
        protocolo,
        link_publico_id: link.id,
      })
      .select("id")
      .single();
    if (!error) ticketId = data.id;
    else if (error.code !== "23505") {
      console.error("insert do ticket falhou", error.code, error.message);
      throw new ErroHttp(500, "Não foi possível registrar a solicitação");
    }
  }
  if (!ticketId) throw new ErroHttp(500, "Não foi possível registrar a solicitação");

  // Conta no limite só o que foi de fato registrado: uma falha nossa não
  // deve consumir as tentativas de quem está reportando o problema.
  await admin.from("tickets_envios_publicos").insert({ link_id: link.id, ip_hash: ipHash });

  for (const a of arquivos) {
    const caminho = `${ticketId}/${crypto.randomUUID()}-${nomeSeguro(a.name)}`;
    const { error } = await admin.storage.from("tickets-anexos").upload(caminho, a, { contentType: a.type });
    if (error) {
      console.error("upload falhou", error.message);
      continue; // o ticket já existe; segue sem o anexo
    }
    await admin.from("tickets_anexos").insert({
      ticket_id: ticketId,
      storage_path: caminho,
      nome: a.name.slice(0, 200),
      tipo_mime: a.type,
      tamanho_bytes: a.size,
    });
  }

  await admin
    .from("tickets_links_publicos")
    .update({ total_envios: link.total_envios + 1, ultimo_envio_em: new Date().toISOString() })
    .eq("id", link.id);

  return { protocolo };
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
      const codigo = new URL(req.url).searchParams.get("codigo") ?? "";
      const link = await buscarLink(admin, codigo);
      return new Response(JSON.stringify({ nome: link.nome }), { status: 200, headers });
    }
    if (req.method === "POST") {
      const resultado = await criarSolicitacao(req, admin);
      return new Response(JSON.stringify(resultado), { status: 200, headers });
    }
    throw new ErroHttp(405, "Método não permitido");
  } catch (e) {
    const status = e instanceof ErroHttp ? e.status : 500;
    const erro = e instanceof ErroHttp ? e.message : "Erro inesperado. Tente novamente.";
    if (!(e instanceof ErroHttp)) console.error(e);
    return new Response(JSON.stringify({ erro }), { status, headers });
  }
});
