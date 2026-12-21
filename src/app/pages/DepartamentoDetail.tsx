import { tint } from "../../lib/cor";
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";
import { getDepartamentosComStats, type DepartamentoComStats } from "../../lib/services/departamentos";
import { getTarefas, type TarefaDB } from "../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../lib/services/okrs";
import { DocumentosDepartamento } from "../components/documentos/DocumentosDepartamento";
import { paraData } from "../../lib/format";
import { estaAtrasada } from "../../lib/indicadoresTarefas";
import { ArrowLeft, Users, CheckSquare, FileText, Target, Calendar, User, Lock, Eye } from "lucide-react";
import { TaskCard } from "../components/common/TaskCard";
import { ParceirosB2B } from "../components/common/ParceirosB2B";
import { SolicitacoesDepartamento } from "../components/solicitacoes/SolicitacoesDepartamento";
import { ReleasesDepartamento } from "../components/departamentos/ReleasesDepartamento";
import DepartamentoFinanceiro from "./DepartamentoFinanceiro";
import DepartamentoComercial from "./DepartamentoComercial";
import { useAuth } from "../context/AuthContext";
import { useTituloPagina } from "../context/TituloPaginaContext";

export default function DepartamentoDetail() {
  const { id } = useParams();
  const { usuario, podeEditar, isLoading: authLoading } = useAuth();

  const [departamento, setDepartamento] = useState<DepartamentoComStats | null>(null);
  useTituloPagina(departamento?.nome);
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      getDepartamentosComStats(),
      getTarefas({ departamento_id: id }),
      getOkrs(id),
    ])
      .then(([depts, t, o]) => {
        setDepartamento(depts.find((d) => d.id === id) ?? null);
        setTarefas(t);
        setOkrs(o);
      })
      .catch((e) => { console.error(e); setErro(e?.message ?? "Erro desconhecido"); })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2 text-[16px]">Carregando...</p>
      </div>
    );
  }

  // Guard: só bloqueia quando o auth já resolveu — evita "Acesso Restrito"
  // durante transições de sessão (buildUsuario ainda em andamento)
  if (!authLoading && departamento && !usuario?.isAdmin && !podeEditar(departamento.id) && !departamento.leitura_aberta) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 rounded-[16px] bg-neg/10 flex items-center justify-center">
          <Lock size={28} className="text-neg" />
        </div>
        <h2 className="text-rise-fg text-[22px] font-semibold">Acesso Restrito</h2>
        <p className="text-rise-fg-3 text-[14px] text-center max-w-[320px]">
          Você não tem permissão para acessar o departamento <span className="text-rise-fg-2 font-semibold">{departamento.nome}</span>.
        </p>
        <Link to="/departamentos" className="mt-2 text-brand text-[14px] hover:underline flex items-center gap-1">
          <ArrowLeft size={14} /> Voltar para Departamentos
        </Link>
      </div>
    );
  }

  if (id === "financeiro" || departamento?.nome?.toLowerCase() === "financeiro") {
    return <DepartamentoFinanceiro />;
  }

  if (id === "comercial" || departamento?.nome?.toLowerCase() === "comercial") {
    return <DepartamentoComercial />;
  }

  if (!departamento) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg p-8 flex flex-col items-center justify-center gap-2">
        <p className="text-rise-fg-2 text-[18px]">{erro ? "Não foi possível carregar o departamento" : "Departamento não encontrado"}</p>
        {erro && <p className="text-rise-fg-3 text-[13px] max-w-[480px] text-center">{erro}</p>}
      </div>
    );
  }

  const semListaTarefas = departamento.id === "produto";

  // KPIs calculados a partir de dados reais
  const total = tarefas.length;
  const concluidas = tarefas.filter((t) => t.status === "concluido").length;
  const emAndamento = tarefas.filter((t) => t.status === "em-andamento").length;
  const atrasadas = tarefas.filter((t) => estaAtrasada(t)).length;
  const taxaConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;
  const progressoMedioOkrs = okrs.length > 0
    ? Math.round(okrs.reduce((acc, o) => acc + o.progresso, 0) / okrs.length)
    : 0;

  const formatarData = (data: string) => {
    const date = paraData(data);
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const kpiCards = [
    { label: "Total de Tarefas", value: total },
    { label: "Concluídas", value: concluidas },
    { label: "Taxa de Conclusão", value: `${taxaConclusao}%` },
    { label: "Em Andamento", value: emAndamento },
    { label: "Atrasadas", value: atrasadas },
    { label: "OKRs Ativos", value: okrs.length },
    { label: "Progresso Médio OKRs", value: `${progressoMedioOkrs}%` },
    { label: "Membros", value: departamento.membros },
  ];

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-lg flex items-center justify-center text-[32px]"
              style={{ backgroundColor: `${tint(departamento.cor, 0x20)}`, color: departamento.cor }}
            >
              {departamento.nome[0]}
            </div>
            <div>
              <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em]">
                {departamento.nome}
              </h1>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center gap-2 text-rise-fg-2">
                  <Users size={16} />
                  <span className="font-normal text-[14px]">
                    {departamento.membros} membros
                  </span>
                </div>
                <div className="flex items-center gap-2 text-rise-fg-2">
                  <CheckSquare size={16} />
                  <span className="font-normal text-[14px]">
                    {departamento.tarefasAbertas} tarefas
                  </span>
                </div>
                <div className="flex items-center gap-2 text-rise-fg-2">
                  <FileText size={16} />
                  <span className="font-normal text-[14px]">
                    {departamento.documentos} documentos
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {!usuario?.isAdmin && !podeEditar(departamento.id) && (
          <div className="mb-6 flex items-center gap-2 rounded-[10px] border border-rise-line-2 bg-rise-surface px-4 py-3 text-rise-fg-2 text-[13px]">
            <Eye size={15} className="flex-shrink-0" />
            Você está vendo este departamento em modo leitura. Só a equipe de {departamento.nome} faz alterações.
          </div>
        )}

        <SolicitacoesDepartamento departamentoId={departamento.id} nome={departamento.nome.trim()} />

        {/* Releases — Produto */}
        {departamento.id === "produto" && (
          <ReleasesDepartamento departamentoId={departamento.id} podeEditar={!!usuario?.isAdmin || podeEditar(departamento.id)} />
        )}

        {/* KPIs */}
        <div className="mb-8">
          <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-4">
            KPIs do Departamento
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {kpiCards.map(({ label, value }) => (
              <div key={label} className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
                <p className="font-medium text-rise-fg-2 text-[14px] mb-2">
                  {label}
                </p>
                <p className="font-semibold text-rise-fg text-[24px]">
                  {value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* OKRs do Departamento */}
        {okrs.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-rise-fg text-[17px] leading-snug flex items-center gap-2">
                <Target size={24} />
                OKRs do Departamento
              </h2>
              <Link
                to="/okrs"
                className="text-brand hover:underline font-medium text-[14px]"
              >
                Ver todos os OKRs
              </Link>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {okrs.map((okr) => (
                <Link key={okr.id} to="/okrs" className="block">
                  <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 hover:border-brand transition-colors cursor-pointer">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="font-semibold text-rise-fg text-[18px] mb-2">
                          {okr.titulo}
                        </h3>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-rise-fg-2 text-[13px] font-normal">
                            {okr.periodo}
                          </span>
                          <span className="text-rise-fg-3">•</span>
                          <div className="flex items-center gap-1">
                            <User size={14} className="text-rise-fg-3" />
                            <span className="text-rise-fg-2 text-[13px] font-normal">
                              {okr.responsavel?.nome ?? "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-brand text-[28px] font-semibold">
                          {okr.progresso}%
                        </p>
                        <p className="text-rise-fg-3 text-[11px] font-normal">
                          progresso
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-4">
                      <div className="w-full bg-rise-raised rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-brand h-full rounded-full transition-colors duration-500"
                          style={{ width: `${okr.progresso}%` }}
                        />
                      </div>
                    </div>

                    {/* Key Results */}
                    {okr.key_results && okr.key_results.length > 0 && (
                      <div className="space-y-3 mb-4 pb-4 border-b border-rise-line">
                        <p className="text-rise-fg-2 text-[12px] font-medium uppercase tracking-wide">
                          Key Results
                        </p>
                        {okr.key_results.map((kr) => (
                          <div key={kr.id} className="bg-rise-raised rounded-lg p-3">
                            <div className="flex items-start justify-between mb-2">
                              <p className="text-rise-fg text-[13px] font-normal flex-1 pr-2">
                                {kr.descricao}
                              </p>
                              <span className="text-pos text-[14px] font-semibold whitespace-nowrap">
                                {kr.progresso}%
                              </span>
                            </div>
                            <div className="w-full bg-rise-surface rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-pos h-full rounded-full transition-colors duration-500"
                                style={{ width: `${kr.progresso}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between mt-2">
                              <p className="text-rise-fg-3 text-[11px] font-normal">
                                {kr.metrica}
                              </p>
                              <p className="text-rise-fg-2 text-[11px] font-normal">
                                {kr.valor_atual.toLocaleString("pt-BR")} / {kr.valor_meta.toLocaleString("pt-BR")} {kr.unidade}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Footer - Datas */}
                    <div className="flex items-center justify-end">
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="text-rise-fg-3" />
                        <span className="text-rise-fg-3 text-[11px] font-normal">
                          {formatarData(okr.data_inicio)} - {formatarData(okr.data_fim)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Parceiros B2B - Exclusivo para Comercial */}
        {departamento.nome.toLowerCase() === "comercial" && <ParceirosB2B />}

        {/* Tasks and Documents — no Produto só documentos (tarefas pesavam a página) */}
        <div className={`grid grid-cols-1 gap-8 ${semListaTarefas ? "" : "lg:grid-cols-2"}`}>
          {/* Tasks */}
          {!semListaTarefas && (
          <div>
            <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-4">
              Tarefas
            </h2>
            {tarefas.length > 0 ? (
              <div className="space-y-3">
                {tarefas.map((task) => (
                  <TaskCard
                    key={task.id}
                    id={task.id}
                    titulo={task.titulo}
                    departamento={departamento.nome}
                    status={task.status}
                    prioridade={task.prioridade}
                    responsavel={task.responsavel?.nome ?? "—"}
                    prazo={task.prazo ?? ""}
                    descricao={task.descricao ?? undefined}
                    recorrente={!!task.recorrencia_id}
                    etapa={task.etapa}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-8 text-center">
                <p className="text-rise-fg-2 font-normal">
                  Nenhuma tarefa encontrada
                </p>
              </div>
            )}
          </div>

          )}

          {/* Documents */}
          <div>
            <h2 className="font-semibold text-rise-fg text-[17px] leading-snug mb-4">
              Documentos
            </h2>
            <DocumentosDepartamento departamentoId={departamento.id} cor={departamento.cor} limite={5} />
          </div>
        </div>
      </div>
    </div>
  );
}
