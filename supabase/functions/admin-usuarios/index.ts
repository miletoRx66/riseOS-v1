// =============================================================================
// RiseOS — Edge Function admin-usuarios
//
// Operações de conta que exigem a Admin API do Supabase (service role):
//   convidar          → envia convite por e-mail e já define cargo e acesso
//   reenviar_convite  → novo link para definir senha
//   desativar         → bloqueia o login (não apaga dados)
//   reativar          → desbloqueia
//
// Só administradores do RiseOS podem chamar. A chave service role existe
// apenas aqui, no servidor; o navegador nunca a vê.
// =============================================================================
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.99.3";

const ORIGENS_PERMITIDAS = [
  "https://rise-os-v1.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
];
const ACESSOS = ["admin", "manager", "member", "viewer"] as const;
type Acesso = (typeof ACESSOS)[number];
const BANIDO_PARA_SEMPRE = "876000h"; // ~100 anos

function cors(origem: string | null): Record<string, string> {
  const permitida = origem && ORIGENS_PERMITIDAS.includes(origem) ? origem : ORIGENS_PERMITIDAS[0];
  return {
    "Access-Control-Allow-Origin": permitida,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

class ErroHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function redirectPara(origem: string | null): string {
  const base = origem && ORIGENS_PERMITIDAS.includes(origem) ? origem : ORIGENS_PERMITIDAS[0];
  return `${base}/redefinir-senha`;
}

async function exigirAdmin(req: Request, admin: SupabaseClient): Promise<string> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new ErroHttp(401, "Não autenticado");
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new ErroHttp(401, "Sessão inválida");
  const { data: ehAdmin, error: e2 } = await admin.rpc("is_admin", { user_id: data.user.id });
  if (e2) throw new ErroHttp(500, "Falha ao verificar permissão");
  if (!ehAdmin) throw new ErroHttp(403, "Apenas administradores podem gerenciar usuários");
  return data.user.id;
}

async function adminsAtivosExceto(admin: SupabaseClient, usuarioId: string): Promise<number> {
  const { data, error } = await admin
    .from("permissoes")
    .select("usuario_id")
    .eq("tipo", "admin")
    .is("departamento_id", null)
    .neq("usuario_id", usuarioId);
  if (error) throw new ErroHttp(500, "Falha ao verificar administradores");
  let ativos = 0;
  for (const { usuario_id } of data ?? []) {
    const { data: u } = await admin.auth.admin.getUserById(usuario_id);
    const banido = u?.user?.banned_until && new Date(u.user.banned_until) > new Date();
    if (u?.user && !banido) ativos++;
  }
  return ativos;
}

async function emailDoUsuario(admin: SupabaseClient, usuarioId: string): Promise<string> {
  const { data, error } = await admin.auth.admin.getUserById(usuarioId);
  if (error || !data.user?.email) throw new ErroHttp(404, "Usuário não encontrado");
  return data.user.email;
}

async function convidar(admin: SupabaseClient, body: Record<string, unknown>, origem: string | null) {
  const email = String(body.email ?? "").trim().toLowerCase();
  const nome = String(body.nome ?? "").trim();
  const cargo = String(body.cargo ?? "").trim() || null;
  const departamentoId = (body.departamento_id as string) || null;
  const acesso = body.acesso as Acesso;
  const departamentoAcesso = (body.departamento_acesso as string) || null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroHttp(400, "E-mail inválido");
  if (!nome) throw new ErroHttp(400, "O nome é obrigatório");
  if (!ACESSOS.includes(acesso)) throw new ErroHttp(400, "Tipo de acesso inválido");
  if (acesso !== "admin" && !departamentoAcesso) throw new ErroHttp(400, "Informe o departamento do acesso");

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { nome },
    redirectTo: redirectPara(origem),
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) {
      throw new ErroHttp(409, "Já existe uma conta com este e-mail");
    }
    throw new ErroHttp(400, `Não foi possível enviar o convite: ${error.message}`);
  }
  const id = data.user.id;

  // O perfil é criado pelo trigger on_auth_user_created; completa os dados.
  const { error: ePerfil } = await admin
    .from("profiles")
    .update({ nome, cargo, departamento_id: departamentoId })
    .eq("id", id);
  if (ePerfil) throw new ErroHttp(500, "Convite enviado, mas falhou ao salvar o perfil");

  const { error: ePerm } = await admin.from("permissoes").insert({
    usuario_id: id,
    tipo: acesso,
    departamento_id: acesso === "admin" ? null : departamentoAcesso,
  });
  if (ePerm) throw new ErroHttp(500, "Convite enviado, mas falhou ao salvar o acesso");

  return { id };
}

async function reenviarConvite(admin: SupabaseClient, body: Record<string, unknown>, origem: string | null) {
  const email = await emailDoUsuario(admin, String(body.usuario_id));
  const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: redirectPara(origem) });
  if (error) throw new ErroHttp(400, `Não foi possível reenviar: ${error.message}`);
  return { ok: true };
}

async function desativar(admin: SupabaseClient, body: Record<string, unknown>, chamadorId: string) {
  const usuarioId = String(body.usuario_id);
  if (usuarioId === chamadorId) throw new ErroHttp(400, "Você não pode desativar a sua própria conta");
  const { data: ehAdmin } = await admin.rpc("is_admin", { user_id: usuarioId });
  if (ehAdmin && (await adminsAtivosExceto(admin, usuarioId)) === 0) {
    throw new ErroHttp(400, "O RiseOS precisa de pelo menos um administrador ativo");
  }
  const { error } = await admin.auth.admin.updateUserById(usuarioId, { ban_duration: BANIDO_PARA_SEMPRE });
  if (error) throw new ErroHttp(400, `Não foi possível desativar: ${error.message}`);
  return { ok: true };
}

async function reativar(admin: SupabaseClient, body: Record<string, unknown>) {
  const { error } = await admin.auth.admin.updateUserById(String(body.usuario_id), { ban_duration: "none" });
  if (error) throw new ErroHttp(400, `Não foi possível reativar: ${error.message}`);
  return { ok: true };
}

Deno.serve(async (req) => {
  const origem = req.headers.get("Origin");
  const headers = { ...cors(origem), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origem) });
  if (req.method !== "POST") return new Response(JSON.stringify({ erro: "Método não permitido" }), { status: 405, headers });

  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const chamadorId = await exigirAdmin(req, admin);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    let resultado: unknown;
    switch (body.acao) {
      case "convidar":
        resultado = await convidar(admin, body, origem);
        break;
      case "reenviar_convite":
        resultado = await reenviarConvite(admin, body, origem);
        break;
      case "desativar":
        resultado = await desativar(admin, body, chamadorId);
        break;
      case "reativar":
        resultado = await reativar(admin, body);
        break;
      default:
        throw new ErroHttp(400, "Ação desconhecida");
    }
    return new Response(JSON.stringify(resultado), { status: 200, headers });
  } catch (e) {
    const status = e instanceof ErroHttp ? e.status : 500;
    const erro = e instanceof ErroHttp ? e.message : "Erro inesperado";
    if (!(e instanceof ErroHttp)) console.error(e);
    return new Response(JSON.stringify({ erro }), { status, headers });
  }
});
