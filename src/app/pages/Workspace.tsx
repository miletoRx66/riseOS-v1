import { tint } from "../../lib/cor";
import { AvatarIniciais } from "../components/common/AvatarIniciais";
import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router";
import { getDepartamentosComStats, type DepartamentoComStats } from "../../lib/services/departamentos";
import { useAuth } from "../context/AuthContext";
import {
  ArrowLeft,
  LayoutDashboard,
  FileText,
  Zap,
  Target,
  Upload,
  Lock,
  AlertCircle,
  LogOut,
} from "lucide-react";
import { WorkspaceOverview } from "../components/workspace/WorkspaceOverview";
import { WorkspaceFormularios } from "../components/workspace/WorkspaceFormularios";
import { WorkspaceDocumentos } from "../components/workspace/WorkspaceDocumentos";
import { WorkspaceAutomacoes } from "../components/workspace/WorkspaceAutomacoes";
import { WorkspaceObjetivos } from "../components/workspace/WorkspaceObjetivos";
import { useTituloPagina } from "../context/TituloPaginaContext";

type TabType = "overview" | "formularios" | "documentos" | "automacoes" | "objetivos";

export default function Workspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario, podeEditar, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [departamento, setDepartamento] = useState<DepartamentoComStats | null>(null);
  useTituloPagina(departamento?.nome);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDepartamentosComStats()
      .then((depts) => setDepartamento(depts.find((d) => d.id === id) ?? null))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const temPermissao = podeEditar(id || "");

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2 text-[16px]">Carregando...</p>
      </div>
    );
  }

  if (!departamento) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle size={48} className="text-neg mx-auto mb-4" />
          <p className="text-rise-fg-2 text-[18px]">Departamento não encontrado</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "overview", label: "Visão Geral", icon: LayoutDashboard },
    { id: "formularios", label: "Formulários", icon: FileText },
    { id: "documentos", label: "Documentos", icon: Upload },
    { id: "automacoes", label: "Automações", icon: Zap },
    { id: "objetivos", label: "Objetivos", icon: Target },
  ];

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/departamentos"
            className="flex items-center gap-2 text-brand hover:underline mb-4 font-medium text-[14px]"
          >
            <ArrowLeft size={16} />
            Voltar para Departamentos
          </Link>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${tint(departamento.cor, 0x20)}`, color: departamento.cor }}
              >
                {departamento.nome[0]}
              </div>
              <div>
                <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em] mb-1">
                  Workspace {departamento.nome}
                </h1>
                <p className="text-rise-fg-2 text-[14px]">
                  Gerencie formulários, documentos, automações e objetivos
                </p>
              </div>
            </div>

            {/* Badge de Permissão */}
            <div
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border ${
                temPermissao
                  ? "bg-pos/10 border-pos/40"
                  : "bg-neg/10 border-neg/40"
              }`}
            >
              {temPermissao ? (
                <>
                  <div className="w-2 h-2 rounded-full bg-pos" />
                  <span className="font-semibold text-pos text-[13px]">
                    Permissão de Edição
                  </span>
                </>
              ) : (
                <>
                  <Lock size={16} className="text-neg" />
                  <span className="font-semibold text-neg text-[13px]">
                    Somente Visualização
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Informações do Usuário Logado */}
        {usuario && (
          <div className="mb-6 bg-rise-surface border border-rise-line-2 rounded-[14px] p-4 flex items-center gap-4">
            <AvatarIniciais nome={usuario.nome} tamanho="lg" />
            <div className="flex-1">
              <p className="font-semibold text-rise-fg text-[15px]">
                {usuario.nome}
              </p>
              <p className="font-normal text-rise-fg-2 text-[13px]">
                {usuario.cargo} • {usuario.email}
              </p>
            </div>
            <div className="px-3 py-1 rounded-full bg-brand/10 border border-brand/40">
              <span className="font-semibold text-brand text-[12px]">
                {usuario.permissoes.includes("admin") ? "ADMIN" : "EXECUTIVO"}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="ml-4 px-3 py-2 rounded-lg bg-err-bg border border-err-bd flex items-center gap-2 hover:bg-neg/20 transition-colors"
            >
              <LogOut size={14} className="text-neg" />
              <span className="font-semibold text-neg text-[12px]">
                Sair
              </span>
            </button>
          </div>
        )}

        {/* Tabs Navigation */}
        <div className="mb-8 border-b border-rise-line">
          <div className="flex gap-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                    isActive
                      ? "border-brand text-brand"
                      : "border-transparent text-rise-fg-2 hover:text-rise-fg"
                  }`}
                >
                  <Icon size={18} />
                  <span className="font-semibold text-[14px]">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div>
          {activeTab === "overview" && (
            <WorkspaceOverview departamento={departamento} temPermissao={temPermissao} />
          )}
          {activeTab === "formularios" && (
            <WorkspaceFormularios departamento={departamento} temPermissao={temPermissao} />
          )}
          {activeTab === "documentos" && (
            <WorkspaceDocumentos departamento={departamento} temPermissao={temPermissao} />
          )}
          {activeTab === "automacoes" && (
            <WorkspaceAutomacoes departamento={departamento} temPermissao={temPermissao} />
          )}
          {activeTab === "objetivos" && (
            <WorkspaceObjetivos departamento={departamento} temPermissao={temPermissao} />
          )}
        </div>
      </div>
    </div>
  );
}