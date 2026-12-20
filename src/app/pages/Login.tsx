import { useState, FormEvent, useEffect } from "react";
import { useNavigate, Link } from "react-router";
import { useAuth } from "../context/AuthContext";
import { Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle } from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  const { login, usuario, isLoading } = useAuth();

  // Redireciona para dashboard se já autenticado (ex: clicou link de confirmação de email)
  useEffect(() => {
    if (!isLoading && usuario) {
      navigate("/", { replace: true });
    }
  }, [usuario, isLoading, navigate]);

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setSucesso(false);
    setCarregando(true);

    try {
      const resultado = await login(email, senha);

      if (resultado.success) {
        setSucesso(true);
        // NÃO navega aqui — o useEffect acima detecta quando usuario é populado
        // pelo onAuthStateChange e faz o navigate("/") com usuario garantidamente setado.
      } else {
        setErro(resultado.message);
        setCarregando(false);
      }
    } catch {
      setErro("Erro inesperado ao fazer login. Tente novamente.");
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-rise-bg grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-0 p-4 lg:p-6">
      {/* Painel da marca */}
      <div
        className="relative overflow-hidden rounded-[16px] lg:rounded-[24px] flex flex-col justify-end p-6 h-[180px] lg:h-auto lg:min-h-[calc(100vh-48px)] bg-[#050505]"
        style={{ backgroundImage: "radial-gradient(120% 80% at 20% 0%, rgba(74,206,173,0.28) 0%, rgba(5,5,5,0) 60%), radial-gradient(90% 70% at 100% 100%, rgba(124,156,255,0.16) 0%, rgba(5,5,5,0) 60%)" }}
        aria-hidden
      >
        <div className="flex items-center gap-3">
          <span className="size-9 rounded-[9px] bg-[#f1f7f7] text-[#0f0f0f] grid place-items-center font-bold text-[18px]">R</span>
          <span className="text-[#ededed] font-semibold text-[22px] tracking-[-0.01em]">Rise OS</span>
        </div>
        <p className="hidden lg:block text-[#8a8a8a] text-[12px] mt-6">Rise Finance · Sistema operacional interno</p>
      </div>

      {/* Formulário */}
      <div className="flex items-start lg:items-center justify-center px-2 py-6 lg:p-6">
        <div className="w-full max-w-[400px]">
          <h1 className="m-0 text-rise-fg font-medium text-[22px] leading-7">Entrar</h1>
          <p className="text-rise-fg-2 text-[14px] mt-1 mb-8">Acesse sua conta para continuar</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="login-email" className="font-medium text-rise-fg-2 text-[13px]">E-mail</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rise-fg-3" aria-hidden />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@risefinance.com.br"
                  required
                  className="w-full h-11 bg-rise-surface border border-rise-line-3 rounded-[10px] text-rise-fg text-[14px] placeholder:text-rise-fg-4 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 transition-colors disabled:opacity-60 pl-10 pr-4"
                  disabled={carregando}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label htmlFor="login-senha" className="font-medium text-rise-fg-2 text-[13px]">Senha</label>
                <Link to="/esqueceu-senha" className="text-brand text-[13px] font-semibold hover:underline">
                  Esqueceu a senha?
                </Link>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rise-fg-3" aria-hidden />
                <input
                  id="login-senha"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-11 bg-rise-surface border border-rise-line-3 rounded-[10px] text-rise-fg text-[14px] placeholder:text-rise-fg-4 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 transition-colors disabled:opacity-60 pl-10 pr-11"
                  disabled={carregando}
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 size-8 grid place-items-center rounded-[8px] text-rise-fg-3 hover:text-rise-fg hover:bg-rise-hover transition-colors"
                  disabled={carregando}
                >
                  {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {erro && (
              <div role="alert" className="bg-err-bg border border-err-bd rounded-[10px] px-3.5 py-3 flex items-start gap-2.5">
                <AlertCircle size={16} className="text-err-tx flex-shrink-0 mt-px" />
                <p className="text-err-tx text-[13px]">{erro}</p>
              </div>
            )}

            {sucesso && (
              <div role="status" className="bg-ok-bg border border-ok-bd rounded-[10px] px-3.5 py-3 flex items-start gap-2.5">
                <CheckCircle size={16} className="text-ok-tx flex-shrink-0 mt-px" />
                <p className="text-ok-tx text-[13px]">Login realizado! Redirecionando…</p>
              </div>
            )}

            <button
              type="submit"
              disabled={carregando || sucesso}
              className="w-full h-12 bg-inverse text-on-inverse hover:bg-inverse-hover rounded-[10px] font-semibold text-[15px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-1"
            >
              {carregando ? "Entrando…" : sucesso ? "Tudo certo!" : "Entrar"}
            </button>
          </form>

          <p className="text-rise-fg-3 text-[13px] mt-8 pt-6 border-t border-rise-line">
            Não tem acesso? Peça um convite a um administrador.
          </p>
        </div>
      </div>
    </div>
  );
}
