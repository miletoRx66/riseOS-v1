// Como mostrar o registro de auditoria (migration 021).

export type AcaoAuditoria = "criou" | "alterou" | "lixeira" | "restaurou" | "excluiu";
export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";

export const ACOES: Record<AcaoAuditoria, { rotulo: string; tom: Tom }> = {
  criou: { rotulo: "Criou", tom: "success" },
  alterou: { rotulo: "Alterou", tom: "info" },
  lixeira: { rotulo: "Mandou para a lixeira", tom: "warning" },
  restaurou: { rotulo: "Restaurou", tom: "brand" },
  excluiu: { rotulo: "Excluiu", tom: "error" },
};

export const TABELAS: Record<string, { rotulo: string; rota?: (id: string) => string }> = {
  tarefas: { rotulo: "Tarefa", rota: (id) => `/tarefas/${id}` },
  okrs: { rotulo: "OKR", rota: (id) => `/okrs/${id}` },
  key_results: { rotulo: "Resultado-chave" },
  documentos: { rotulo: "Documento" },
  tickets: { rotulo: "Ticket", rota: () => "/tickets" },
  solicitacoes: { rotulo: "Solicitação", rota: (id) => `/solicitacoes/${id}` },
  formularios: { rotulo: "Formulário", rota: (id) => `/formularios/${id}` },
  pipeline_parceiros: { rotulo: "Parceiro (pipeline)" },
  hub_links: { rotulo: "Atalho do Hub", rota: () => "/hub" },
  permissoes: { rotulo: "Permissão", rota: () => "/usuarios" },
  departamentos: { rotulo: "Departamento", rota: (id) => `/departamentos/${id}` },
  status_config: { rotulo: "Etapa" },
  tarefa_recorrencias: { rotulo: "Recorrência", rota: () => "/tarefas/recorrencias" },
  profiles: { rotulo: "Perfil", rota: () => "/usuarios" },
  leads: { rotulo: "Lead", rota: (id) => `/leads?lead=${id}` },
  lead_origens: { rotulo: "Origem de leads", rota: () => "/leads" },
  departamento_releases: { rotulo: "Release", rota: () => "/departamentos/produto" },
  departamento_projetos: { rotulo: "Projeto (Produto)", rota: () => "/departamentos/produto" },
  social_conteudos: { rotulo: "Conteúdo (Social)", rota: (id) => `/social?conteudo=${id}` },
  social_opcoes: { rotulo: "Opção do Social", rota: () => "/social" },
  roadmap_itens: { rotulo: "Item do roadmap", rota: () => "/roadmap" },
  rh_colaboradores: { rotulo: "Ficha de RH", rota: () => "/rh?aba=colaboradores" },
  rh_ausencias: { rotulo: "Ausência", rota: () => "/rh?aba=ausencias" },
  rh_registros: { rotulo: "Log de RH", rota: () => "/rh?aba=log" },
};

const CAMPOS: Record<string, string> = {
  titulo: "Título", descricao: "Descrição", status: "Situação", prioridade: "Prioridade", prazo: "Prazo",
  responsavel_id: "Responsável", departamento_id: "Área", departamento_destino: "Área", visibilidade: "Visibilidade",
  progresso: "Progresso", valor_atual: "Valor atual", valor_meta: "Meta", data_inicio: "Início", data_fim: "Fim",
  periodo: "Período", nome: "Nome", cargo: "Cargo", tipo: "Tipo", url: "Link", categoria: "Categoria",
  etapa_id: "Etapa", resolucao: "Resolução", publico: "Link público", campos: "Perguntas", label: "Nome",
  cor: "Cor", ativo: "Ativa", frequencia: "Frequência", parceiro: "Parceiro", aum: "AUM", tags: "Etiquetas",
  usuario_id: "Pessoa", categoria_id: "Categoria", produto: "Produto", proximos_passos: "Próximos passos",
  inicio: "Início", entrega_prevista: "Entrega prevista", entrega_real: "Entrega real", leitura_aberta: "Aberto para a empresa",
  versao: "Versão", data: "Data", hora: "Hora", canais: "Canais", formato_id: "Formato", objetivo_id: "Objetivo", copy: "Copy", orientacoes: "Orientações", legenda: "Legenda", link_arte: "Link da arte", link_publicacao: "Link da publicação", rotulo: "Nome", trimestre: "Trimestre", compromisso: "Compromisso", situacao: "Situação", regime: "Regime", admissao: "Admissão", desligamento: "Desligamento", gestor_id: "Gestor", fim: "Fim", motivo_recusa: "Motivo da recusa", observacao: "Observação", observacoes: "Observações", email: "E-mail", modulo: "Módulo", p0: "P0", okr_id: "OKR", projeto_id: "Projeto",
};

export const rotuloCampo = (c: string) => CAMPOS[c] ?? c.replace(/_/g, " ");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Valor legível; ids de pessoas viram nomes quando conhecidos. */
export function valorLegivel(v: unknown, pessoa: (id: string) => string | undefined): string {
  if (v === null || v === undefined || v === "") return "vazio";
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (Array.isArray(v)) return v.length ? (v.every((x) => typeof x !== "object") ? v.join(", ") : `${v.length} itens`) : "vazio";
  if (typeof v === "object") return "(conteúdo)";
  const s = String(v);
  if (UUID.test(s)) return pessoa(s) ?? "registro";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.split("-").reverse().join("/");
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

export interface MudancaCampo {
  campo: string;
  de: string;
  para: string;
}

/** Lista "campo: de → para" a partir do jsonb gravado no banco. */
export function descreverAlteracoes(
  acao: AcaoAuditoria,
  alteracoes: Record<string, unknown> | null,
  pessoa: (id: string) => string | undefined,
): MudancaCampo[] {
  if (!alteracoes || acao === "excluiu" || acao === "criou") return [];
  return Object.entries(alteracoes).map(([campo, v]) => {
    const par = (v ?? {}) as { de?: unknown; para?: unknown };
    return { campo: rotuloCampo(campo), de: valorLegivel(par.de, pessoa), para: valorLegivel(par.para, pessoa) };
  });
}

export interface LinhaAuditoria {
  criado_em: string;
  acao: AcaoAuditoria;
  tabela: string;
  resumo: string | null;
  usuario: string | null;
  departamento: string | null;
  mudancas: MudancaCampo[];
}

function celula(v: string): string {
  let t = v;
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** CSV para Excel em português (";" e BOM). */
export function auditoriaParaCsv(linhas: LinhaAuditoria[], fuso = "America/Sao_Paulo"): string {
  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "medium" });
  const cab = ["Data", "Pessoa", "Ação", "Tipo", "Item", "Área", "Mudanças"];
  const corpo = linhas.map((l) => [
    fmt.format(new Date(l.criado_em)),
    l.usuario ?? "Sistema",
    ACOES[l.acao]?.rotulo ?? l.acao,
    TABELAS[l.tabela]?.rotulo ?? l.tabela,
    l.resumo ?? "",
    l.departamento ?? "",
    l.mudancas.map((m) => `${m.campo}: ${m.de} → ${m.para}`).join(" | "),
  ]);
  return "﻿" + [cab, ...corpo].map((r) => r.map(celula).join(";")).join("\r\n") + "\r\n";
}
