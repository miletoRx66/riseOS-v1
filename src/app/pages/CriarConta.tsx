import { Link } from "react-router";
import { ArrowLeft, MailCheck } from "lucide-react";

/**
 * O cadastro público é desativado no Supabase: o acesso ao RiseOS é por
 * convite de um administrador (tela Usuários). Esta página explica isso para
 * quem chegar pelo endereço antigo /criar-conta.
 */
export default function CriarConta() {
  return (
    <div className="min-h-screen bg-rise-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-rise-surface border border-rise-line rounded-2xl p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-rise-fg-3 hover:text-[#14E9BC] text-[13px] mb-6 transition-colors"
        >
          <ArrowLeft size={14} /> Voltar para o login
        </Link>

        <div className="w-12 h-12 rounded-full bg-[#14E9BC]/10 flex items-center justify-center mb-4">
          <MailCheck size={24} className="text-[#14E9BC]" />
        </div>
        <h1 className="text-rise-fg text-[22px] font-bold mb-2">Acesso por convite</h1>
        <p className="text-rise-fg-2 text-[14px] leading-relaxed">
          Para entrar no RiseOS, peça a um administrador que envie um convite para o seu e-mail. Você
          receberá um link para criar a sua senha e já entrará com o acesso definido para você.
        </p>
      </div>
    </div>
  );
}
