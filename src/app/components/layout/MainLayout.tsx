import { useState, useEffect, Fragment } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Building2,
  CheckSquare,
  FileText,
  BarChart3,
  Target,
  LogOut,
  MessageSquare,
  Sun,
  Moon,
  Globe,
  Activity,
  Ticket,
  Inbox,
  ClipboardList,
  History,
  UserPlus, Megaphone, Map as MapIcon, CalendarOff, Contact,
  Trash2,
  UserCog,
  Menu,
  X,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { AvatarIniciais } from "../common/AvatarIniciais";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { supabase } from "../../../lib/supabase";
import { NotificacoesBell } from "./NotificacoesBell";
import { TituloPaginaProvider, useTituloPaginaAtual } from "../../context/TituloPaginaContext";
import { montarMigalhas } from "../../../lib/migalhas";

export function MainLayout() {
  return (
    <TituloPaginaProvider>
      <Shell />
    </TituloPaginaProvider>
  );
}

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { usuario, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const tituloAtual = useTituloPaginaAtual();
  const [hasUnread, setHasUnread] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [recolhida, setRecolhida] = useState(() => {
    try { return localStorage.getItem("riseos.sidebar.recolhida") === "1"; } catch { return false; }
  });
  const alternarRecolhida = () => {
    setRecolhida((v) => {
      try { localStorage.setItem("riseos.sidebar.recolhida", v ? "0" : "1"); } catch { /* sem armazenamento */ }
      return !v;
    });
  };

  // Fecha sidebar ao mudar de rota (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!usuario) return;

    const channel = supabase
      .channel("layout-notificacoes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notificacoes",
          filter: `usuario_id=eq.${usuario.id}`,
        },
        (payload: { new: { tipo?: string } }) => {
          if (
            payload.new.tipo === "nova_mensagem" &&
            !window.location.pathname.startsWith("/mensagens")
          ) {
            setHasUnread(true);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.id]);

  useEffect(() => {
    if (location.pathname.startsWith("/mensagens")) {
      setHasUnread(false);
    }
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isAdmin = usuario?.isAdmin ?? false;
  const nome = usuario?.nome || "Usuário";
  const cargo = usuario?.cargo || (isAdmin ? "Administrador" : "");

  type Item = { path: string; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean; soLeads?: boolean };
  const perms = usuario?.permissoes ?? [];
  const veLeads = isAdmin || perms.includes("editar-comercial") || perms.includes("editar-mkt");
  const secoes: { titulo: string; itens: Item[] }[] = [
    {
      titulo: "Geral",
      itens: [
        { path: "/",              label: "Início",        icon: LayoutDashboard },
        { path: "/tarefas",       label: "Tarefas",       icon: CheckSquare },
        { path: "/okrs",          label: "OKRs",          icon: Target },
        { path: "/departamentos", label: "Departamentos", icon: Building2 },
        { path: "/roadmap",       label: "Roadmap",       icon: MapIcon },
        { path: "/leads",         label: "Leads",         icon: UserPlus, soLeads: true },
        { path: "/social",        label: "Social",        icon: Megaphone },
      ],
    },
    {
      titulo: "Comunicação",
      itens: [
        { path: "/mensagens",  label: "Mural de comunicação", icon: MessageSquare },
        { path: "/solicitacoes", label: "Solicitações",       icon: Inbox },
        { path: "/ausencias",  label: "Minhas ausências",     icon: CalendarOff },
        { path: "/formularios", label: "Formulários",         icon: ClipboardList },
        { path: "/tickets",    label: "Tickets",              icon: Ticket },
        { path: "/documentos", label: "Documentos",           icon: FileText },
        { path: "/hub",        label: "Hub de links",         icon: Globe },
      ],
    },
    {
      titulo: "Análise",
      itens: [
        { path: "/relatorios", label: "Relatórios",   icon: BarChart3 },
        { path: "/bi",         label: "BI integrado", icon: Activity, adminOnly: true },
      ],
    },
    {
      titulo: "Administração",
      itens: [
        { path: "/rh",        label: "RH",        icon: Contact, adminOnly: true },
        { path: "/usuarios",  label: "Usuários",  icon: UserCog, adminOnly: true },
        { path: "/auditoria", label: "Auditoria", icon: History, adminOnly: true },
        { path: "/lixeira",   label: "Lixeira",   icon: Trash2 },
      ],
    },
  ]
    .map((sec) => ({ ...sec, itens: (sec.itens as Item[]).filter((i) => (!i.adminOnly || isAdmin) && (!i.soLeads || veLeads)) }))
    .filter((sec) => sec.itens.length > 0);

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    if (path === "/departamentos") return /^\/(departamentos|workspace)(\/|$)/.test(location.pathname);
    if (path === "/relatorios") return /^\/(relatorios|relatorio)(\/|$)/.test(location.pathname);
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const migalhas = montarMigalhas(location.pathname, tituloAtual);

  useEffect(() => {
    const atual = migalhas[migalhas.length - 1]?.label;
    document.title = atual && location.pathname !== "/" ? `${atual} · Rise OS` : "Rise OS";
  }, [migalhas.map((m) => m.label).join("|"), location.pathname]);

  const itemCls = (active: boolean, c: boolean) =>
    `flex items-center gap-2.5 min-h-10 ${c ? "justify-center px-0" : "px-3"} py-2 rounded-[8px] text-[13px] font-medium transition-colors ${
      active ? "bg-rise-raised text-rise-fg" : "text-rise-fg-2 hover:bg-rise-hover hover:text-rise-fg"
    }`;

  const sidebarContent = (c: boolean) => (
    <>
      {/* Marca */}
      <div className={`flex items-center ${c ? "flex-col gap-3 px-0 pt-1 pb-4" : "justify-between px-1 pt-1 pb-5"}`}>
        <Link to="/" className="flex items-center gap-2.5 min-w-0" aria-label="Rise OS — início">
          <span className="size-7 rounded-[7px] bg-inverse text-on-inverse grid place-items-center flex-shrink-0 font-bold text-[14px]">R</span>
          {!c && <span className="font-semibold text-rise-fg text-[15px] tracking-[-0.01em]">Rise OS</span>}
        </Link>
        {/* Recolher / expandir (desktop) */}
        <button
          type="button"
          className="hidden md:grid size-8 place-items-center rounded-[8px] text-rise-fg-3 hover:bg-rise-hover hover:text-rise-fg transition-colors"
          onClick={alternarRecolhida}
          aria-label={c ? "Expandir menu" : "Recolher menu"}
          aria-expanded={!c}
          title={c ? "Expandir menu" : "Recolher menu"}
        >
          {c ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        {/* Fechar drawer (mobile) */}
        <button
          type="button"
          className="md:hidden size-8 grid place-items-center rounded-[8px] text-rise-fg-3 hover:bg-rise-hover hover:text-rise-fg"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Menu */}
      <nav className="flex-1 overflow-y-auto -mx-1 px-1" aria-label="Menu principal">
        {secoes.map((sec, i) => (
          <div key={sec.titulo} className="flex flex-col gap-0.5">
            {c ? (
              i > 0 && <div className="my-3 mx-2 border-t border-rise-line" aria-hidden />
            ) : (
              <p className={`text-[11px] font-semibold uppercase tracking-[0.08em] text-rise-fg-3 px-2.5 pb-2 ${i === 0 ? "pt-1" : "pt-[18px]"}`}>
                {sec.titulo}
              </p>
            )}
            {sec.itens.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-label={c ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  title={c ? item.label : undefined}
                  className={itemCls(active, c)}
                >
                  <span className="relative flex-shrink-0">
                    <Icon size={18} />
                    {item.path === "/mensagens" && hasUnread && (
                      <span className="absolute -top-0.5 -right-0.5 size-2 bg-neg rounded-full ring-2 ring-rise-surface" />
                    )}
                  </span>
                  {!c && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Rodapé: usuário + sair */}
      <div className={`mt-3 pt-3 border-t border-rise-line flex items-center gap-2 ${c ? "flex-col" : ""}`}>
        <Link
          to="/perfil"
          title={c ? `${nome} · Meu perfil` : "Meu perfil"}
          aria-label={c ? "Meu perfil" : undefined}
          aria-current={isActive("/perfil") ? "page" : undefined}
          className={`flex items-center gap-2.5 min-w-0 rounded-[8px] transition-colors hover:bg-rise-hover ${c ? "p-1" : "flex-1 p-1.5"} ${isActive("/perfil") ? "bg-rise-raised" : ""}`}
        >
          <AvatarIniciais nome={nome} tamanho="sm" />
          {!c && (
            <span className="min-w-0">
              <span className="block font-medium text-rise-fg text-[13px] truncate">{nome}</span>
              {cargo && <span className="block text-rise-fg-3 text-[12px] truncate">{cargo}</span>}
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sair"
          title="Sair"
          className="size-8 grid place-items-center rounded-[8px] text-rise-fg-3 hover:bg-err-bg hover:text-neg transition-colors flex-shrink-0"
        >
          <LogOut size={16} />
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-rise-bg">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-[8px] focus:bg-inverse focus:text-on-inverse text-[13px] font-semibold"
      >
        Pular para o conteúdo
      </a>

      {/* ── Menu lateral desktop ── */}
      <aside
        className={`hidden md:flex md:flex-col flex-shrink-0 sticky top-0 h-screen bg-rise-surface border-r border-rise-line pt-4 pb-3 transition-[width] duration-200 ${recolhida ? "w-[72px] px-3" : "w-[240px] px-3"}`}
      >
        {sidebarContent(recolhida)}
      </aside>

      {/* ── Menu lateral mobile (gaveta) ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] z-40 md:hidden" onClick={() => setSidebarOpen(false)} aria-hidden />
      )}
      <aside
        aria-hidden={!sidebarOpen}
        className={`fixed top-0 left-0 h-full w-[272px] max-w-[85vw] bg-rise-surface border-r border-rise-line pt-4 pb-3 px-3 flex flex-col z-50 md:hidden transition-transform duration-200 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full invisible"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* ── Conteúdo ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Barra superior */}
        <header className="sticky top-0 z-30 h-14 flex items-center gap-3 px-3 md:px-6 bg-[color-mix(in_srgb,var(--rise-bg)_86%,transparent)] backdrop-blur-[8px] border-b border-rise-line-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menu"
            className="md:hidden size-[34px] grid place-items-center rounded-[8px] text-rise-fg-2 hover:bg-rise-hover hover:text-rise-fg"
          >
            <Menu size={20} />
          </button>

          <nav aria-label="Você está em" className="min-w-0 flex-1">
            <ol className="flex items-center gap-1.5 text-[13px] leading-5 min-w-0">
              {migalhas.map((m, i) => {
                const ultima = i === migalhas.length - 1;
                return (
                  <Fragment key={i}>
                    {i > 0 && <ChevronRight size={14} className={`text-rise-fg-4 flex-shrink-0 ${i < migalhas.length - 1 ? "max-sm:hidden" : ""}`} aria-hidden />}
                    <li className={`min-w-0 ${!ultima ? "max-sm:hidden flex-shrink-0" : "truncate"}`}>
                      {m.to && !ultima ? (
                        <Link to={m.to} className="text-rise-fg-3 hover:text-rise-fg transition-colors whitespace-nowrap">{m.label}</Link>
                      ) : (
                        <span aria-current="page" className="text-rise-fg font-medium truncate block">{m.label}</span>
                      )}
                    </li>
                  </Fragment>
                );
              })}
            </ol>
          </nav>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
              title={theme === "dark" ? "Tema claro" : "Tema escuro"}
              className="size-[34px] grid place-items-center rounded-[8px] text-rise-fg-2 hover:bg-rise-hover hover:text-rise-fg transition-colors"
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {usuario && <NotificacoesBell userId={usuario.id} />}
            <Link to="/perfil" aria-label="Meu perfil" title={nome} className="ml-1 rounded-full">
              <AvatarIniciais nome={nome} tamanho="sm" />
            </Link>
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="flex-1 overflow-auto focus:outline-none">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
