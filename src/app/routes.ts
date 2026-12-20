import type { ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { ProtectedLayout } from "./components/layout/ProtectedLayout";
import Login from "./pages/Login";

/**
 * Carrega cada página sob demanda (code splitting por rota).
 * Se um deploy novo removeu o arquivo da versão antiga que a aba ainda usa,
 * recarrega a página uma vez para buscar a versão atual.
 */
const pagina = (carregar: () => Promise<{ default: ComponentType }>) => async () => {
  try {
    const m = await carregar();
    sessionStorage.removeItem("riseos-chunk-reload");
    return { Component: m.default };
  } catch (e) {
    if (!sessionStorage.getItem("riseos-chunk-reload")) {
      sessionStorage.setItem("riseos-chunk-reload", "1");
      window.location.reload();
    }
    throw e;
  }
};

/**
 * Router configuration for Rise Admin System
 * 
 * Routes:
 * - /login - Página de autenticação
 * - / - Dashboard principal com métricas e visão geral (protegido)
 * - /departamentos - Lista de departamentos (protegido)
 * - /departamentos/:id - Detalhes de um departamento específico ou painel financeiro (protegido)
 * - /workspace/:id - Workspace completo do departamento (protegido)
 * - /tarefas - Gestão de tarefas com filtros (protegido)
 * - /tarefas/kanban - Visualização em quadro Kanban (protegido)
 * - /tarefas/nova - Criar nova tarefa (protegido)
 * - /tarefas/recorrencias - Gestão de recorrências de tarefas (protegido)
 * - /tarefas/:id - Detalhes de uma tarefa específica (protegido)
 * - /tarefas/:id/editar - Editar tarefa existente (protegido)
 * - /okrs - Gestão e orquestra de OKRs (protegido)
 * - /mensagens - Sistema de mensageria P2P e canais de departamento (protegido)
 * - /documentos - Gestão de documentos e conteúdos (protegido)
 * - /relatorios - Relatórios e análises consolidadas (protegido)
 * - /relatorio/:id - Relatório detalhado de um departamento específico (protegido)
 * - * - Página 404
 */
export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/esqueceu-senha",
    lazy: pagina(() => import("./pages/EsqueceuSenha")),
  },
  {
    path: "/redefinir-senha",
    lazy: pagina(() => import("./pages/RedefinirSenha")),
  },
  {
    path: "/criar-conta",
    lazy: pagina(() => import("./pages/CriarConta")),
  },
  {
    // Formulário público de solicitações (sem login)
    path: "/solicitacao/:codigo",
    lazy: pagina(() => import("./pages/SolicitacaoPublica")),
  },
  {
    // Formulário com link público (sem login)
    path: "/f/:codigo",
    lazy: pagina(() => import("./pages/FormularioPublico")),
  },
  {
    path: "/",
    Component: ProtectedLayout,
    children: [
      { index: true, lazy: pagina(() => import("./pages/Dashboard")) },
      { path: "departamentos", lazy: pagina(() => import("./pages/Departamentos")) },
      { path: "departamentos/:id", lazy: pagina(() => import("./pages/DepartamentoDetail")) },
      { path: "workspace/:id", lazy: pagina(() => import("./pages/Workspace")) },
      { path: "tarefas", lazy: pagina(() => import("./pages/Tarefas")) },
      { path: "tarefas/kanban", lazy: pagina(() => import("./pages/TarefasKanban")) },
      { path: "tarefas/nova", lazy: pagina(() => import("./pages/NovaTarefa")) },
      { path: "tarefas/recorrencias", lazy: pagina(() => import("./pages/TarefasRecorrencias")) },
      { path: "tarefas/:id", lazy: pagina(() => import("./pages/TarefaDetail")) },
      { path: "tarefas/:id/editar", lazy: pagina(() => import("./pages/EditarTarefa")) },
      { path: "okrs", lazy: pagina(() => import("./pages/OKRs")) },
      { path: "okrs/:id", lazy: pagina(() => import("./pages/OKRDetail")) },
      { path: "perfil", lazy: pagina(() => import("./pages/Perfil")) },
      { path: "mensagens", lazy: pagina(() => import("./pages/Messages")) },
      { path: "documentos", lazy: pagina(() => import("./pages/Documentos")) },
      { path: "relatorios", lazy: pagina(() => import("./pages/Relatorios")) },
      { path: "relatorio/:id", lazy: pagina(() => import("./pages/RelatorioDepartamento")) },
      { path: "hub", lazy: pagina(() => import("./pages/Hub")) },
      { path: "bi", lazy: pagina(() => import("./pages/BI")) },
      { path: "tickets", lazy: pagina(() => import("./pages/Tickets")) },
      { path: "solicitacoes", lazy: pagina(() => import("./pages/Solicitacoes")) },
      { path: "solicitacoes/:id", lazy: pagina(() => import("./pages/SolicitacaoDetail")) },
      { path: "formularios", lazy: pagina(() => import("./pages/Formularios")) },
      { path: "formularios/novo", lazy: pagina(() => import("./pages/FormularioEditor")) },
      { path: "formularios/:id", lazy: pagina(() => import("./pages/FormularioDetail")) },
      { path: "formularios/:id/editar", lazy: pagina(() => import("./pages/FormularioEditor")) },
      { path: "lixeira", lazy: pagina(() => import("./pages/Lixeira")) },
      { path: "leads", lazy: pagina(() => import("./pages/Leads")) },
      { path: "social", lazy: pagina(() => import("./pages/Social")) },
      { path: "roadmap", lazy: pagina(() => import("./pages/Roadmap")) },
      { path: "rh", lazy: pagina(() => import("./pages/RH")) },
      { path: "ausencias", lazy: pagina(() => import("./pages/MinhasAusencias")) },
      { path: "auditoria", lazy: pagina(() => import("./pages/Auditoria")) },
      { path: "usuarios", lazy: pagina(() => import("./pages/Usuarios")) },
      { path: "*", lazy: pagina(() => import("./pages/NotFound")) },
    ],
  },
]);