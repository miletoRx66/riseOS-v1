// Caminho da página ("migalhas de pão") mostrado na barra superior.
export interface Migalha {
  label: string;
  to?: string; // ausente = página atual
}

const SECOES: Record<string, string> = {
  departamentos: "Departamentos",
  workspace: "Departamentos",
  tarefas: "Tarefas",
  okrs: "OKRs",
  perfil: "Meu perfil",
  mensagens: "Mural de comunicação",
  documentos: "Documentos",
  relatorios: "Relatórios",
  relatorio: "Relatórios",
  hub: "Hub de links",
  bi: "BI integrado",
  tickets: "Tickets",
  solicitacoes: "Solicitações",
  formularios: "Formulários",
  lixeira: "Lixeira",
  leads: "Leads",
  social: "Social",
  roadmap: "Roadmap",
  rh: "RH",
  ausencias: "Minhas ausências",
  auditoria: "Auditoria",
  usuarios: "Usuários",
};

const RAIZ_SECAO: Record<string, string> = {
  workspace: "/departamentos",
  relatorio: "/relatorios",
};

const SUBPAGINAS: Record<string, Record<string, string>> = {
  tarefas: { kanban: "Kanban", nova: "Nova tarefa", recorrencias: "Recorrências" },
  formularios: { novo: "Novo formulário" },
};

/**
 * Monta o caminho a partir da URL. `titulo` é o nome do item aberto
 * (tarefa, OKR, departamento), informado pela própria página quando carrega.
 */
export function montarMigalhas(pathname: string, titulo?: string | null): Migalha[] {
  const partes = pathname.split("/").filter(Boolean);
  if (partes.length === 0) return [{ label: "Início" }];

  const [secao, item, acao] = partes;
  const nomeSecao = SECOES[secao];
  if (!nomeSecao) return [{ label: "Página não encontrada" }];

  const raiz = RAIZ_SECAO[secao] ?? `/${secao}`;
  if (!item) return [{ label: nomeSecao }];

  const migalhas: Migalha[] = [{ label: nomeSecao, to: raiz }];
  const sub = SUBPAGINAS[secao]?.[item];
  if (sub) {
    migalhas.push({ label: sub });
    return migalhas;
  }

  const nomeItem = titulo?.trim() || "Detalhes";
  if (acao === "editar") {
    migalhas.push({ label: nomeItem, to: `/${secao}/${item}` }, { label: "Editar" });
  } else {
    migalhas.push({ label: nomeItem });
  }
  return migalhas;
}
