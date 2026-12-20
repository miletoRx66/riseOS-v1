import { useState, FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { supabase } from "../../lib/supabase";
import { User, Lock, Save, Eye, EyeOff } from "lucide-react";

export default function Perfil() {
  const { usuario } = useAuth();
  const { success, error } = useToast();

  const [nome, setNome] = useState(usuario?.nome ?? "");
  const [cargo, setCargo] = useState(usuario?.cargo ?? "");
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenhas, setMostrarSenhas] = useState(false);
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  async function handleSalvarPerfil(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) { error("Nome é obrigatório"); return; }
    if (!usuario?.id) return;
    setSalvandoPerfil(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: err } = await (supabase.from("profiles") as any)
        .update({ nome: nome.trim(), cargo: cargo.trim() || null })
        .eq("id", usuario.id);
      if (err) throw err;
      success("Perfil atualizado com sucesso!");
    } catch (err: unknown) {
      error(err instanceof Error ? err.message : "Erro ao atualizar perfil");
    } finally {
      setSalvandoPerfil(false);
    }
  }

  async function handleAlterarSenha(e: FormEvent) {
    e.preventDefault();
    if (!novaSenha || novaSenha.length < 6) { error("A nova senha precisa ter pelo menos 6 caracteres"); return; }
    if (novaSenha !== confirmarSenha) { error("As senhas não coincidem"); return; }
    setSalvandoSenha(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password: novaSenha });
      if (err) throw err;
      success("Senha alterada com sucesso!");
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarSenha("");
    } catch (err: unknown) {
      error(err instanceof Error ? err.message : "Erro ao alterar senha");
    } finally {
      setSalvandoSenha(false);
    }
  }

  function getIniciais(nome: string) {
    return nome.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[640px] mx-auto">
        <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em] mb-8">
          Meu perfil
        </h1>

        {/* Avatar + Info */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 mb-6 flex items-center gap-5">
          <div className="size-16 rounded-full bg-rise-subtle flex items-center justify-center text-[22px] font-semibold text-rise-fg tracking-[0.02em] flex-shrink-0" aria-hidden>
            {usuario?.nome ? getIniciais(usuario.nome) : "?"}
          </div>
          <div>
            <h2 className="text-rise-fg text-[18px] font-semibold">{usuario?.nome}</h2>
            <p className="text-rise-fg-2 text-[14px] mt-0.5">{usuario?.cargo || "Sem cargo"}</p>
            <p className="text-rise-fg-3 text-[13px] mt-0.5">{usuario?.email}</p>
          </div>
        </div>

        {/* Editar perfil */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 mb-6">
          <div className="flex items-center gap-2 mb-5">
            <User size={16} className="text-rise-fg-3" aria-hidden />
            <h3 className="text-rise-fg text-[16px] font-semibold">Informações pessoais</h3>
          </div>

          <form onSubmit={handleSalvarPerfil} className="space-y-4">
            <div>
              <label className="block text-rise-fg-2 text-[13px] mb-1.5 font-medium">
                Nome completo *
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
            <div>
              <label className="block text-rise-fg-2 text-[13px] mb-1.5 font-medium">
                Cargo
              </label>
              <input
                type="text"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="Ex: Gerente de Projetos"
                className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
            <div>
              <label className="block text-rise-fg-2 text-[13px] mb-1.5 font-medium">
                E-mail
              </label>
              <input
                type="email"
                value={usuario?.email ?? ""}
                disabled
                className="w-full bg-rise-raised border border-rise-line-2 rounded-[10px] px-4 py-2.5 text-rise-fg-3 text-[14px] cursor-not-allowed"
              />
              <p className="text-rise-fg-3 text-[12px] mt-1.5">O e-mail não pode ser alterado aqui</p>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={salvandoPerfil}
                className="bg-inverse text-on-inverse h-10 px-4 rounded-[10px] font-semibold text-[14px] flex items-center gap-2 hover:bg-inverse-hover transition-colors disabled:opacity-50"
              >
                <Save size={16} />
                {salvandoPerfil ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </form>
        </div>

        {/* Alterar senha */}
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6">
          <div className="flex items-center gap-2 mb-5">
            <Lock size={16} className="text-rise-fg-3" aria-hidden />
            <h3 className="text-rise-fg text-[16px] font-semibold">Alterar senha</h3>
          </div>

          <form onSubmit={handleAlterarSenha} className="space-y-4">
            <div>
              <label className="block text-rise-fg-2 text-[13px] mb-1.5 font-medium">
                Nova senha *
              </label>
              <div className="relative">
                <input
                  type={mostrarSenhas ? "text" : "password"}
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenhas(!mostrarSenhas)}
                  aria-label={mostrarSenhas ? "Ocultar senhas" : "Mostrar senhas"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-rise-fg-3 hover:text-rise-fg transition-colors"
                >
                  {mostrarSenhas ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {novaSenha.length > 0 && novaSenha.length < 6 && (
                <p className="text-neg text-[11px] mt-1">Mínimo 6 caracteres</p>
              )}
            </div>
            <div>
              <label className="block text-rise-fg-2 text-[13px] mb-1.5 font-medium">
                Confirmar nova senha *
              </label>
              <input
                type={mostrarSenhas ? "text" : "password"}
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2.5 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
              {confirmarSenha.length > 0 && novaSenha !== confirmarSenha && (
                <p className="text-neg text-[11px] mt-1">As senhas não coincidem</p>
              )}
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={salvandoSenha || !novaSenha || !confirmarSenha}
                className="bg-rise-raised text-rise-fg border border-rise-line-3 h-10 px-4 rounded-[10px] font-semibold text-[14px] flex items-center gap-2 hover:bg-rise-hover transition-colors disabled:opacity-50"
              >
                <Lock size={16} />
                {salvandoSenha ? "Alterando..." : "Alterar senha"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
