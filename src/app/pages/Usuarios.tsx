import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import { Loader2, Mail, Pencil, Search, ShieldCheck, UserPlus, UserX, UserCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import {
  convidarUsuario,
  definirAcesso,
  desativarUsuario,
  listarUsuarios,
  reativarUsuario,
  reenviarConvite,
  type UsuarioGestao,
} from "../../lib/services/gestaoUsuarios";
import {
  ACESSOS,
  ACESSO_CONFIG,
  STATUS_USUARIO_CONFIG,
  validarFormularioUsuario,
  type Acesso,
} from "../../lib/acessos";

interface Formulario {
  email: string;
  nome: string;
  cargo: string;
  departamento_id: string;
  acesso: Acesso;
  departamento_acesso: string;
}

const FORM_VAZIO: Formulario = {
  email: "",
  nome: "",
  cargo: "",
  departamento_id: "",
  acesso: "member",
  departamento_acesso: "",
};

function ultimoAcesso(iso: string | null): string {
  if (!iso) return "Nunca";
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Ontem";
  if (dias < 30) return `Há ${dias} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

function Selo({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: `${color}1f`, color }}
    >
      {label}
    </span>
  );
}

export default function Usuarios() {
  const { usuario } = useAuth();
  const toast = useToast();
  const [usuarios, setUsuarios] = useState<UsuarioGestao[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [modal, setModal] = useState<{ modo: "convidar" } | { modo: "editar"; alvo: UsuarioGestao } | null>(null);
  const [form, setForm] = useState<Formulario>(FORM_VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [acaoEmAndamento, setAcaoEmAndamento] = useState<string | null>(null);

  async function carregar() {
    try {
      setUsuarios(await listarUsuarios());
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!usuario?.isAdmin) return;
    carregar();
    getDepartamentos().then(setDepartamentos).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.isAdmin]);

  const nomeDept = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (id: string | null) => (id ? m.get(id) ?? id : "—");
  }, [departamentos]);

  const filtrados = usuarios.filter((u) => {
    const q = busca.trim().toLowerCase();
    return !q || u.nome.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.cargo ?? "").toLowerCase().includes(q);
  });

  const contagem = {
    ativos: usuarios.filter((u) => u.status === "ativo").length,
    pendentes: usuarios.filter((u) => u.status === "convite_pendente").length,
    admins: usuarios.filter((u) => u.acesso === "admin" && u.status !== "desativado").length,
  };

  if (!usuario) return null;
  if (!usuario.isAdmin) return <Navigate to="/" replace />;

  function abrirConvite() {
    setForm(FORM_VAZIO);
    setErros({});
    setModal({ modo: "convidar" });
  }

  function abrirEdicao(u: UsuarioGestao) {
    setForm({
      email: u.email,
      nome: u.nome,
      cargo: u.cargo ?? "",
      departamento_id: u.departamento_id ?? "",
      acesso: u.acesso === "nenhum" ? "member" : u.acesso,
      departamento_acesso: u.departamento_acesso ?? u.departamento_id ?? "",
    });
    setErros({});
    setModal({ modo: "editar", alvo: u });
  }

  async function salvar() {
    if (!modal) return;
    const convite = modal.modo === "convidar";
    const dados = {
      nome: form.nome.trim(),
      cargo: form.cargo.trim(),
      departamento_id: form.departamento_id || null,
      acesso: form.acesso,
      departamento_acesso: form.acesso === "admin" ? null : form.departamento_acesso || null,
    };
    const e = validarFormularioUsuario({ email: form.email, ...dados }, convite);
    setErros(e);
    if (Object.keys(e).length) return;

    setSalvando(true);
    try {
      if (convite) {
        await convidarUsuario(form.email.trim().toLowerCase(), dados);
        toast.success(`Convite enviado para ${form.email.trim()}`);
      } else {
        await definirAcesso(modal.alvo.id, dados);
        toast.success("Acesso atualizado");
      }
      setModal(null);
      await carregar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  async function executar(u: UsuarioGestao, acao: "reenviar" | "desativar" | "reativar") {
    if (acao === "desativar" && !confirm(`Desativar ${u.nome}? A pessoa não conseguirá mais entrar. Os dados dela são mantidos e a conta pode ser reativada.`)) return;
    setAcaoEmAndamento(u.id);
    try {
      if (acao === "reenviar") {
        await reenviarConvite(u.id);
        toast.success(`Novo link enviado para ${u.email}`);
      } else if (acao === "desativar") {
        await desativarUsuario(u.id);
        toast.success(`${u.nome} foi desativado`);
      } else {
        await reativarUsuario(u.id);
        toast.success(`${u.nome} foi reativado`);
      }
      await carregar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setAcaoEmAndamento(null);
    }
  }

  const campo = "w-full bg-rise-raised border rounded-lg px-3 py-2.5 text-rise-fg text-[14px] focus:border-[#14E9BC] focus:outline-none";
  const erroCls = (k: string) => (erros[k] ? "border-[#ec5d5e]" : "border-rise-line");

  return (
    <div className="min-h-screen bg-rise-bg p-4 md:p-8">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div>
            <h1 className="text-rise-fg text-[28px] font-bold">Usuários</h1>
            <p className="text-rise-fg-2 text-[14px] mt-1">
              {contagem.ativos} ativos · {contagem.pendentes} convites pendentes · {contagem.admins} administradores
            </p>
          </div>
          <button
            onClick={abrirConvite}
            className="bg-[#14E9BC] text-[#000] px-5 py-2.5 rounded-lg font-semibold text-[14px] flex items-center gap-2 hover:bg-[#12d4a8] transition-colors"
          >
            <UserPlus size={18} /> Convidar pessoa
          </button>
        </div>

        <div className="relative mb-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-rise-fg-3" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, e-mail ou cargo"
            className="w-full bg-rise-surface border border-rise-line rounded-lg pl-11 pr-4 py-3 text-rise-fg text-[14px] focus:border-[#14E9BC] focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 size={24} className="text-[#14E9BC] animate-spin" />
          </div>
        ) : (
          <div className="bg-rise-surface border border-rise-line rounded-lg overflow-x-auto">
            <table className="w-full text-left min-w-[860px]">
              <thead>
                <tr className="border-b border-rise-line text-rise-fg-3 text-[12px] uppercase tracking-wide">
                  <th className="px-4 py-3 font-semibold">Pessoa</th>
                  <th className="px-4 py-3 font-semibold">Cargo · Departamento</th>
                  <th className="px-4 py-3 font-semibold">Acesso</th>
                  <th className="px-4 py-3 font-semibold">Situação</th>
                  <th className="px-4 py-3 font-semibold">Último acesso</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtrados.map((u) => {
                  const acesso = ACESSO_CONFIG[u.acesso];
                  const status = STATUS_USUARIO_CONFIG[u.status];
                  const ocupado = acaoEmAndamento === u.id;
                  const souEu = u.id === usuario.id;
                  return (
                    <tr key={u.id} className={`border-b border-rise-line last:border-0 ${u.status === "desativado" ? "opacity-60" : ""}`}>
                      <td className="px-4 py-3">
                        <p className="text-rise-fg text-[14px] font-semibold">
                          {u.nome} {souEu && <span className="text-rise-fg-4 font-normal">(você)</span>}
                        </p>
                        <p className="text-rise-fg-3 text-[12px]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-rise-fg-2 text-[13px]">
                        {u.cargo ?? <span className="text-rise-fg-4">Sem cargo</span>}
                        <span className="text-rise-fg-4"> · {nomeDept(u.departamento_id)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1 items-start">
                          <Selo label={acesso.label} color={acesso.color} />
                          {u.acesso !== "admin" && u.departamento_acesso && (
                            <span className="text-rise-fg-4 text-[11px]">em {nomeDept(u.departamento_acesso)}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3"><Selo label={status.label} color={status.color} /></td>
                      <td className="px-4 py-3 text-rise-fg-2 text-[13px]">{ultimoAcesso(u.ultimo_acesso)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {ocupado ? (
                            <Loader2 size={16} className="text-[#14E9BC] animate-spin m-2" />
                          ) : (
                            <>
                              <button onClick={() => abrirEdicao(u)} title="Editar acesso"
                                className="p-2 rounded-lg text-rise-fg-3 hover:text-[#14E9BC] hover:bg-rise-raised transition-colors">
                                <Pencil size={16} />
                              </button>
                              {u.status === "convite_pendente" && (
                                <button onClick={() => executar(u, "reenviar")} title="Reenviar convite"
                                  className="p-2 rounded-lg text-rise-fg-3 hover:text-[#14E9BC] hover:bg-rise-raised transition-colors">
                                  <Mail size={16} />
                                </button>
                              )}
                              {!souEu && (u.status === "desativado" ? (
                                <button onClick={() => executar(u, "reativar")} title="Reativar"
                                  className="p-2 rounded-lg text-rise-fg-3 hover:text-[#28d939] hover:bg-rise-raised transition-colors">
                                  <UserCheck size={16} />
                                </button>
                              ) : (
                                <button onClick={() => executar(u, "desativar")} title="Desativar"
                                  className="p-2 rounded-lg text-rise-fg-3 hover:text-[#ec5d5e] hover:bg-rise-raised transition-colors">
                                  <UserX size={16} />
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtrados.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-rise-fg-3 text-[14px]">Nenhuma pessoa encontrada</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={() => !salvando && setModal(null)}>
          <div className="bg-rise-surface border border-rise-line rounded-xl w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-rise-fg text-[20px] font-bold">
                {modal.modo === "convidar" ? "Convidar pessoa" : `Editar ${modal.alvo.nome}`}
              </h2>
              <button onClick={() => setModal(null)} disabled={salvando} className="text-rise-fg-3 hover:text-rise-fg">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {modal.modo === "convidar" ? (
                <div>
                  <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">E-mail *</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="nome@risefinance.com.br" className={`${campo} ${erroCls("email")}`} />
                  {erros.email && <p className="text-[#ec5d5e] text-[12px] mt-1">{erros.email}</p>}
                </div>
              ) : (
                <p className="text-rise-fg-3 text-[13px]">{modal.alvo.email}</p>
              )}

              <div>
                <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">Nome *</label>
                <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  className={`${campo} ${erroCls("nome")}`} />
                {erros.nome && <p className="text-[#ec5d5e] text-[12px] mt-1">{erros.nome}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">Cargo</label>
                  <input value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                    placeholder="Ex.: CFO" className={`${campo} border-rise-line`} />
                </div>
                <div>
                  <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">Departamento</label>
                  <select value={form.departamento_id}
                    onChange={(e) => setForm({
                      ...form,
                      departamento_id: e.target.value,
                      departamento_acesso: form.departamento_acesso || e.target.value,
                    })}
                    className={`${campo} border-rise-line`}>
                    <option value="">Nenhum</option>
                    {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nome.trim()}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">Acesso *</label>
                <div className="space-y-2">
                  {ACESSOS.map((a) => (
                    <label key={a}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        form.acesso === a ? "border-[#14E9BC] bg-[#14E9BC]/5" : "border-rise-line hover:border-rise-fg-4"
                      }`}>
                      <input type="radio" name="acesso" checked={form.acesso === a}
                        onChange={() => setForm({ ...form, acesso: a })} className="mt-1 accent-[#14E9BC]" />
                      <span>
                        <span className="text-rise-fg text-[14px] font-semibold flex items-center gap-1.5">
                          {a === "admin" && <ShieldCheck size={14} className="text-[#14E9BC]" />}
                          {ACESSO_CONFIG[a].label}
                        </span>
                        <span className="text-rise-fg-3 text-[12px]">{ACESSO_CONFIG[a].descricao}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {form.acesso !== "admin" && (
                <div>
                  <label className="block text-rise-fg text-[13px] font-semibold mb-1.5">Departamento deste acesso *</label>
                  <select value={form.departamento_acesso}
                    onChange={(e) => setForm({ ...form, departamento_acesso: e.target.value })}
                    className={`${campo} ${erroCls("departamento_acesso")}`}>
                    <option value="">Selecione</option>
                    {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nome.trim()}</option>)}
                  </select>
                  {erros.departamento_acesso && <p className="text-[#ec5d5e] text-[12px] mt-1">{erros.departamento_acesso}</p>}
                </div>
              )}

              {modal.modo === "convidar" && (
                <p className="text-rise-fg-3 text-[12px]">
                  A pessoa recebe um e-mail para criar a senha e entra já com este acesso.
                </p>
              )}
            </div>

            <div className="flex gap-2 mt-6">
              <button onClick={salvar} disabled={salvando}
                className="flex-1 bg-[#14E9BC] text-[#000] py-2.5 rounded-lg font-semibold text-[14px] hover:bg-[#12d4a8] transition-colors disabled:opacity-50">
                {salvando ? "Salvando..." : modal.modo === "convidar" ? "Enviar convite" : "Salvar"}
              </button>
              <button onClick={() => setModal(null)} disabled={salvando}
                className="px-5 py-2.5 bg-rise-raised text-rise-fg-2 rounded-lg font-semibold text-[14px] hover:bg-rise-subtle transition-colors">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
