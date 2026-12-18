import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { getTarefaById, atualizarTarefa, type TarefaDB } from "../../lib/services/tarefas";
import { getEtapas } from "../../lib/services/etapas";
import { mudancaDeEtapa, ordenarEtapas, STATUS_BASE, type Etapa } from "../../lib/etapas";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { criarComentario, type ComentarioDB } from "../../lib/services/comentarios";
import { toggleSubtarefa, deletarTarefa, criarSubtarefas, excluirSubtarefa, atualizarSubtarefa } from "../../lib/services/tarefas";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { CampoMencao, TextoComMencoes } from "../components/common/CampoMencao";
import { extrairMencoes, type AlvoMencao } from "../../lib/mencoes";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { HistoricoTarefa } from "../components/tarefas/HistoricoTarefa";
import { diasDeAtraso } from "../../lib/indicadoresTarefas";
import { paraData } from "../../lib/format";
import {
  ArrowLeft,
  Calendar,
  User,
  Tag,
  CheckCircle2,
  Circle,
  Clock,
  MessageSquare,
  Paperclip,
  MoreVertical,
  Edit,
  Trash2,
  Send,
  ExternalLink,
  Eye,
  Reply,
  Loader2,
  Plus,
} from "lucide-react";

// Renderiza a descrição preservando quebras de linha e reconhecendo
// seções numeradas ("1. Título") e itens de lista ("- item") como
// estrutura visual, em vez de jogar tudo num parágrafo só.
function DescricaoFormatada({ texto }: { texto: string }) {
  const linhas = texto.split("\n");

  return (
    <div className="space-y-2">
      {linhas.map((linha, index) => {
        const trimmed = linha.trim();

        if (!trimmed) {
          return <div key={index} className="h-2" />;
        }

        if (/^\d+[.)]\s/.test(trimmed)) {
          return (
            <p
              key={index}
              className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[14px] mt-4 first:mt-0 break-words"
            >
              {trimmed}
            </p>
          );
        }

        if (trimmed.startsWith("- ")) {
          return (
            <div key={index} className="flex items-start gap-2 pl-2">
              <span className="text-rise-fg-3 mt-1.5 text-[6px] shrink-0">●</span>
              <p className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[14px] leading-relaxed break-words">
                {trimmed.slice(2)}
              </p>
            </div>
          );
        }

        return (
          <p
            key={index}
            className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[14px] leading-relaxed break-words"
          >
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export default function TarefaDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const { toast } = useToast();

  const [tarefa, setTarefa] = useState<TarefaDB | null>(null);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [comentarios, setComentarios] = useState<ComentarioDB[]>([]);

  const [subtarefas, setSubtarefas] = useState<any[]>([]);
  const [togglingSubtarefa, setTogglingSubtarefa] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [novaSubtarefa, setNovaSubtarefa] = useState("");
  const [adicionandoSubtarefa, setAdicionandoSubtarefa] = useState(false);
  const [excluindoSubtarefa, setExcluindoSubtarefa] = useState<string | null>(null);
  const [versaoHistorico, setVersaoHistorico] = useState(0);
  const [usuarios, setUsuarios] = useState<UsuarioDB[]>([]);
  const [novaSubResp, setNovaSubResp] = useState("");
  const [novaSubPrazo, setNovaSubPrazo] = useState("");
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [salvandoEtapa, setSalvandoEtapa] = useState(false);

  const alvosMencao = useMemo<AlvoMencao[]>(
    () => [
      ...usuarios.map((u) => ({ tipo: "usuario" as const, id: u.id, nome: u.nome })),
      ...departamentos.map((d) => ({ tipo: "departamento" as const, id: d.id, nome: d.nome })),
    ],
    [usuarios, departamentos],
  );

  const [novoComentario, setNovoComentario] = useState("");
  const [enviandoComentario, setEnviandoComentario] = useState(false);
  const [erroComentario, setErroComentario] = useState<string | null>(null);

  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [enviandoResposta, setEnviandoResposta] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      id ? getTarefaById(id) : Promise.resolve(null),
      getDepartamentos(),
      getUsuarios().catch(() => [] as UsuarioDB[]),
    ])
      .then(([t, depts, users]) => {
        setUsuarios(users);
        setTarefa(t);
        setDepartamentos(depts);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawComentarios = (t as any)?.comentarios ?? [];
        setComentarios(rawComentarios);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawSubtarefas = (t as any)?.subtarefas ?? [];
        setSubtarefas(rawSubtarefas);
        if (t?.departamento_id) getEtapas(t.departamento_id).then(setEtapas).catch(() => setEtapas([]));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleMudarEtapa = async (etapaId: string) => {
    if (!tarefa) return;
    const etapa = etapas.find((e) => e.id === etapaId) ?? null;
    setSalvandoEtapa(true);
    try {
      await atualizarTarefa(tarefa.id, mudancaDeEtapa(etapa, tarefa.status) as never);
      const atualizada = await getTarefaById(tarefa.id);
      if (atualizada) setTarefa((t) => (t ? { ...t, status: atualizada.status, etapa_id: atualizada.etapa_id, etapa: atualizada.etapa } : t));
      setVersaoHistorico((v) => v + 1);
    } catch (err) {
      toast(`Não foi possível mudar a etapa: ${err instanceof Error ? err.message : (err as { message?: string })?.message ?? "erro desconhecido"}`, "error");
    } finally {
      setSalvandoEtapa(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2 text-[16px]">Carregando...</p>
      </div>
    );
  }

  if (!tarefa) {
    return (
      <div className="min-h-screen bg-rise-bg p-8">
        <div className="max-w-[1200px] mx-auto">
          <div className="bg-rise-surface border border-rise-line rounded-lg p-12 text-center">
            <p className="text-rise-fg-2 font-['Inter:Regular',sans-serif] text-[16px] mb-6">
              Tarefa não encontrada
            </p>
            <Link
              to="/tarefas"
              className="text-[#14E9BC] hover:underline font-['Inter:Medium',sans-serif] text-[14px]"
            >
              Voltar para Tarefas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const departamento = departamentos.find((d) => d.id === tarefa.departamento_id);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tarefaExt = tarefa as any;
  const subtarefasConcluidas = tarefaExt.subtarefas?.filter((s: any) => s.concluida).length || 0;
  const totalSubtarefas = tarefaExt.subtarefas?.length || 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "planejamento": return "#6B8AFF";
      case "em-andamento": return "#28d939";
      case "concluido": return "#bdbdbd";
      case "pausado": return "#ff6b6b";
      default: return "#bdbdbd";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "planejamento": return "Planejamento";
      case "em-andamento": return "Em Andamento";
      case "concluido": return "Concluído";
      case "pausado": return "Pausado";
      default: return status;
    }
  };

  const getPrioridadeColor = (prioridade: string) => {
    switch (prioridade) {
      case "alta": return "#ff6b6b";
      case "media": return "#FFA500";
      case "baixa": return "#6B8AFF";
      default: return "#bdbdbd";
    }
  };

  const formatarData = (data: string) => {
    return paraData(data).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatarDataHora = (data: string) => {
    return new Date(data).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleAdicionarComentario = async () => {
    if (!novoComentario.trim() || !usuario || !id) return;
    setEnviandoComentario(true);
    setErroComentario(null);
    try {
      const novo = await criarComentario({
        tarefa_id: id,
        autor_id: usuario.id,
        conteudo: novoComentario.trim(),
        ...extrairMencoes(novoComentario, alvosMencao),
      });
      // Garante que o join do autor está presente mesmo que o backend não retorne
      if (!novo.autor) {
        novo.autor = { id: usuario.id, nome: usuario.nome, avatar_url: usuario.avatar };
      }
      setComentarios((prev) => [...prev, novo]);
      setNovoComentario("");
    } catch (err) {
      setErroComentario("Erro ao enviar comentário. Tente novamente.");
      console.error("Erro ao criar comentário:", err);
    } finally {
      setEnviandoComentario(false);
    }
  };

  const handleAdicionarResposta = async (parentId: string) => {
    const texto = replyTexts[parentId]?.trim();
    if (!texto || !usuario || !id) return;
    setEnviandoResposta(parentId);
    try {
      const nova = await criarComentario({
        tarefa_id: id,
        autor_id: usuario.id,
        conteudo: texto,
        parent_id: parentId,
        ...extrairMencoes(texto, alvosMencao),
      });
      if (!nova.autor) {
        nova.autor = { id: usuario.id, nome: usuario.nome, avatar_url: usuario.avatar };
      }
      setComentarios((prev) => [...prev, nova]);
      setReplyTexts((prev) => ({ ...prev, [parentId]: "" }));
      setReplyingTo(null);
    } catch (err) {
      console.error("Erro ao criar resposta:", err);
    } finally {
      setEnviandoResposta(null);
    }
  };

  const handleToggleSubtarefa = async (subtarefaId: string, concluida: boolean) => {
    setTogglingSubtarefa(subtarefaId);
    try {
      await toggleSubtarefa(subtarefaId, !concluida);
      setSubtarefas((prev: any[]) =>
        prev.map((s) => s.id === subtarefaId ? { ...s, concluida: !concluida } : s)
      );
    } catch (err) {
      console.error("Erro ao atualizar subtarefa:", err);
    } finally {
      setTogglingSubtarefa(null);
      setVersaoHistorico((v) => v + 1);
    }
  };

  const handleAdicionarSubtarefa = async () => {
    if (!id || !novaSubtarefa.trim()) return;
    setAdicionandoSubtarefa(true);
    try {
      await criarSubtarefas(
        id,
        [{ titulo: novaSubtarefa.trim(), responsavel_id: novaSubResp || undefined, prazo: novaSubPrazo || undefined }],
        subtarefas.length,
      );
      const t = await getTarefaById(id);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setSubtarefas((t as any)?.subtarefas ?? []);
      setNovaSubtarefa("");
      setNovaSubResp("");
      setNovaSubPrazo("");
    } catch (err) {
      console.error("Erro ao adicionar subtarefa:", err);
      toast("Não foi possível adicionar a subtarefa", "error");
    } finally {
      setAdicionandoSubtarefa(false);
    }
  };

  const handleAtualizarSubtarefa = async (subId: string, updates: { responsavel_id?: string | null; prazo?: string | null }) => {
    const anterior = subtarefas;
    setSubtarefas((prev: any[]) =>
      prev.map((s) =>
        s.id === subId
          ? {
              ...s,
              ...updates,
              ...(updates.responsavel_id !== undefined
                ? { responsavel: usuarios.find((u) => u.id === updates.responsavel_id) ?? null }
                : {}),
            }
          : s,
      ),
    );
    try {
      await atualizarSubtarefa(subId, updates);
      setVersaoHistorico((v) => v + 1);
    } catch (err) {
      console.error("Erro ao atualizar subtarefa:", err);
      setSubtarefas(anterior);
      toast("Não foi possível atualizar a subtarefa", "error");
    }
  };

  const handleExcluirSubtarefa = async (subtarefaId: string) => {
    setExcluindoSubtarefa(subtarefaId);
    try {
      await excluirSubtarefa(subtarefaId);
      setSubtarefas((prev: any[]) => prev.filter((s) => s.id !== subtarefaId));
    } catch (err) {
      console.error("Erro ao excluir subtarefa:", err);
    } finally {
      setExcluindoSubtarefa(null);
    }
  };

  const handleExcluirTarefa = async () => {
    if (!id || !window.confirm("Tem certeza que deseja excluir esta tarefa?")) return;
    setExcluindo(true);
    try {
      await deletarTarefa(id);
      toast("Tarefa excluída", "success");
      navigate("/tarefas");
    } catch (err) {
      console.error("Erro ao excluir tarefa:", err);
      toast(`Não foi possível excluir: ${err instanceof Error ? err.message : "erro desconhecido"}`, "error");
      setExcluindo(false);
    }
  };

  // Mesma regra da função excluir_tarefa no banco
  const podeExcluir = !!tarefa && !!usuario && (tarefa.criado_por === usuario.id || usuario.isAdmin);

  const comentariosRaiz = comentarios.filter((c) => !c.parent_id);

  return (
    <div className="min-h-screen bg-rise-bg p-8">
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate("/tarefas")}
            className="flex items-center gap-2 text-rise-fg-2 hover:text-[#14E9BC] transition-colors mb-4 font-['Inter:Medium',sans-serif] text-[14px]"
          >
            <ArrowLeft size={20} />
            Voltar para Tarefas
          </button>

          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h1 className="font-['Inter:Bold',sans-serif] font-bold text-rise-fg text-[32px] mb-2">
                {tarefa.titulo}
              </h1>
              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className="px-3 py-1 rounded-full text-[12px] font-['Inter:Semi_Bold',sans-serif]"
                  style={{
                    backgroundColor: `${departamento?.cor}20`,
                    color: departamento?.cor,
                  }}
                >
                  {departamento?.nome}
                </span>
                <span
                  className="px-3 py-1 rounded-full text-[12px] font-['Inter:Semi_Bold',sans-serif]"
                  style={{
                    backgroundColor: `${getStatusColor(tarefa.status)}20`,
                    color: getStatusColor(tarefa.status),
                  }}
                >
                  {getStatusLabel(tarefa.status)}
                </span>
                {etapas.length > 0 && (
                  <select
                    value={tarefa.etapa_id ?? ""}
                    onChange={(e) => handleMudarEtapa(e.target.value)}
                    disabled={salvandoEtapa}
                    title="Etapa do departamento"
                    className="px-3 py-1 rounded-full text-[12px] font-['Inter:Semi_Bold',sans-serif] border border-rise-line bg-rise-raised focus:outline-none focus:border-[#14E9BC] disabled:opacity-50"
                    style={{ color: tarefa.etapa?.cor ?? undefined }}
                  >
                    <option value="">Etapa: nenhuma</option>
                    {STATUS_BASE.map((b) => {
                      const doGrupo = ordenarEtapas(etapas).filter((e) => e.status_base === b.valor);
                      if (!doGrupo.length) return null;
                      return (
                        <optgroup key={b.valor} label={b.rotulo}>
                          {doGrupo.map((e) => (
                            <option key={e.id} value={e.id}>{e.label}</option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                )}
                <span
                  className="px-3 py-1 rounded-full text-[12px] font-['Inter:Semi_Bold',sans-serif]"
                  style={{
                    backgroundColor: `${getPrioridadeColor(tarefa.prioridade)}20`,
                    color: getPrioridadeColor(tarefa.prioridade),
                  }}
                >
                  Prioridade: {tarefa.prioridade.charAt(0).toUpperCase() + tarefa.prioridade.slice(1)}
                </span>
                {tarefa.tipo && (
                  <span className="px-3 py-1 rounded-full text-[12px] font-['Inter:Semi_Bold',sans-serif] bg-rise-raised border border-rise-line text-rise-fg-2">
                    {tarefa.tipo.charAt(0).toUpperCase() + tarefa.tipo.slice(1)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate(`/tarefas/${id}/editar`)}
                className="bg-rise-raised border border-rise-line text-rise-fg px-4 py-2 rounded-lg font-['Inter:Medium',sans-serif] text-[14px] flex items-center gap-2 hover:bg-rise-subtle transition-colors"
              >
                <Edit size={16} />
                Editar
              </button>
              <button className="bg-rise-raised border border-rise-line text-rise-fg px-3 py-2 rounded-lg hover:bg-rise-subtle transition-colors">
                <MoreVertical size={20} />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Descrição */}
            <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
              <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-4">
                Descrição
              </h2>
              {tarefa.descricao ? (
                <DescricaoFormatada texto={tarefa.descricao} />
              ) : (
                <p className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[14px] leading-relaxed">
                  Nenhuma descrição disponível.
                </p>
              )}

              {tarefa.tags && tarefa.tags.length > 0 && (
                <div className="mt-6 pt-6 border-t border-rise-line">
                  <h3 className="font-['Inter:Medium',sans-serif] text-rise-fg-2 text-[14px] mb-3 flex items-center gap-2">
                    <Tag size={16} />
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {tarefa.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-rise-raised border border-rise-line rounded-full text-[#14E9BC] text-[12px] font-['Inter:Medium',sans-serif]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Links Externos */}
            {tarefaExt.tarefa_links && tarefaExt.tarefa_links.length > 0 && (
              <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
                <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-4 flex items-center gap-2">
                  <ExternalLink size={20} />
                  Links ({tarefaExt.tarefa_links.length})
                </h2>
                <div className="space-y-2">
                  {tarefaExt.tarefa_links.map((link: any) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-rise-raised rounded-lg hover:bg-rise-subtle transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-[#14E9BC]/10 rounded flex items-center justify-center flex-shrink-0">
                          <ExternalLink size={16} className="text-[#14E9BC]" />
                        </div>
                        <div>
                          <p className="font-['Inter:Medium',sans-serif] text-rise-fg text-[14px] group-hover:text-[#14E9BC] transition-colors">
                            {link.titulo}
                          </p>
                          <p className="text-rise-fg-3 text-[12px] font-['Inter:Regular',sans-serif] capitalize">
                            {link.tipo}
                          </p>
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-rise-fg-4 group-hover:text-[#14E9BC] transition-colors flex-shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Subtarefas */}
            <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px]">
                  Subtarefas
                </h2>
                {subtarefas.length > 0 && (
                  <span className="text-rise-fg-2 text-[14px] font-['Inter:Regular',sans-serif]">
                    {subtarefas.filter((s: any) => s.concluida).length}/{subtarefas.length}
                  </span>
                )}
              </div>

              {subtarefas.length > 0 && (
                <div className="space-y-3 mb-4">
                  {subtarefas.map((subtarefa: any) => (
                    <div
                      key={subtarefa.id}
                      className="w-full flex flex-wrap items-center gap-3 p-3 bg-rise-raised rounded-lg hover:bg-rise-subtle transition-colors"
                    >
                      <button
                        onClick={() => handleToggleSubtarefa(subtarefa.id, subtarefa.concluida)}
                        disabled={togglingSubtarefa === subtarefa.id}
                        className="flex items-start gap-3 flex-1 text-left disabled:opacity-60"
                      >
                        {subtarefa.concluida ? (
                          <CheckCircle2 size={20} className="text-[#28d939] mt-0.5 flex-shrink-0" />
                        ) : (
                          <Circle size={20} className="text-rise-fg-4 mt-0.5 flex-shrink-0" />
                        )}
                        <span
                          className={`font-['Inter:Regular',sans-serif] text-[14px] ${
                            subtarefa.concluida ? "text-rise-fg-3 line-through" : "text-rise-fg"
                          }`}
                        >
                          {subtarefa.titulo}
                        </span>
                      </button>
                      <select
                        value={subtarefa.responsavel_id ?? ""}
                        onChange={(e) => handleAtualizarSubtarefa(subtarefa.id, { responsavel_id: e.target.value || null })}
                        title="Responsável"
                        className="bg-transparent border border-rise-line rounded-md px-2 py-1 text-[12px] text-rise-fg-2 max-w-[150px] focus:border-[#14E9BC] focus:outline-none"
                      >
                        <option value="">Sem responsável</option>
                        {usuarios.map((u) => (
                          <option key={u.id} value={u.id}>{u.nome}</option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={subtarefa.prazo ?? ""}
                        onChange={(e) => handleAtualizarSubtarefa(subtarefa.id, { prazo: e.target.value || null })}
                        title="Prazo"
                        className={`bg-transparent border border-rise-line rounded-md px-2 py-1 text-[12px] focus:border-[#14E9BC] focus:outline-none ${
                          subtarefa.prazo && !subtarefa.concluida && subtarefa.prazo < new Date().toLocaleDateString("sv-SE")
                            ? "text-[#ec5d5e]"
                            : "text-rise-fg-2"
                        }`}
                      />
                      <button
                        onClick={() => handleExcluirSubtarefa(subtarefa.id)}
                        disabled={excluindoSubtarefa === subtarefa.id}
                        className="text-rise-fg-3 hover:text-[#ff6b6b] transition-colors shrink-0 disabled:opacity-60"
                        title="Excluir subtarefa"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-[1fr_170px_150px_auto] gap-3">
                <input
                  type="text"
                  value={novaSubtarefa}
                  onChange={(e) => setNovaSubtarefa(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAdicionarSubtarefa();
                    }
                  }}
                  placeholder="Título da subtarefa"
                  className="bg-rise-raised border border-rise-line rounded-lg px-4 py-2 text-rise-fg font-['Inter:Regular',sans-serif] text-[14px] focus:border-[#14E9BC] focus:outline-none"
                />
                <select
                  value={novaSubResp}
                  onChange={(e) => setNovaSubResp(e.target.value)}
                  className="bg-rise-raised border border-rise-line rounded-lg px-3 py-2 text-rise-fg-2 text-[13px] focus:border-[#14E9BC] focus:outline-none"
                >
                  <option value="">Responsável</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>{u.nome}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={novaSubPrazo}
                  onChange={(e) => setNovaSubPrazo(e.target.value)}
                  title="Prazo (opcional)"
                  className="bg-rise-raised border border-rise-line rounded-lg px-3 py-2 text-rise-fg-2 text-[13px] focus:border-[#14E9BC] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAdicionarSubtarefa}
                  disabled={adicionandoSubtarefa || !novaSubtarefa.trim()}
                  className="bg-rise-raised border border-rise-line text-[#14E9BC] px-4 py-2 rounded-lg hover:bg-rise-subtle transition-colors flex items-center gap-2 font-['Inter:Medium',sans-serif] text-[14px] whitespace-nowrap disabled:opacity-60"
                >
                  <Plus size={16} />
                  Adicionar
                </button>
              </div>
            </div>

            {/* Comentários */}
            <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
              <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-6 flex items-center gap-2">
                <MessageSquare size={20} />
                Comentários ({comentariosRaiz.length})
              </h2>

              {/* Novo comentário */}
              <div className="mb-6">
                <CampoMencao
                  value={novoComentario}
                  onChange={setNovoComentario}
                  alvos={alvosMencao}
                  onSubmit={handleAdicionarComentario}
                  placeholder="Adicione um comentário... Use @ para mencionar pessoas ou departamentos (Ctrl+Enter envia)"
                  disabled={enviandoComentario}
                />
                {erroComentario && (
                  <p className="text-[#ec5d5e] text-[12px] mt-1 font-['Inter:Regular',sans-serif]">
                    {erroComentario}
                  </p>
                )}
                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleAdicionarComentario}
                    disabled={!novoComentario.trim() || enviandoComentario}
                    className="bg-[#14E9BC] text-[#000] px-4 py-2 rounded-lg font-['Inter:Semi_Bold',sans-serif] text-[14px] flex items-center gap-2 hover:bg-[#12d4a8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {enviandoComentario ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Send size={16} />
                    )}
                    {enviandoComentario ? "Enviando..." : "Comentar"}
                  </button>
                </div>
              </div>

              {/* Lista de comentários com threading */}
              {comentariosRaiz.length > 0 ? (
                <div className="space-y-4">
                  {comentariosRaiz.map((comentario) => {
                    const respostas = comentarios.filter((c) => c.parent_id === comentario.id);
                    const isReplying = replyingTo === comentario.id;
                    const nomeAutor = comentario.autor?.nome ?? "Usuário";
                    const inicialAutor = nomeAutor.charAt(0).toUpperCase();

                    return (
                      <div key={comentario.id}>
                        {/* Comentário principal */}
                        <div className="bg-rise-raised rounded-lg p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#14E9BC]/20 flex items-center justify-center flex-shrink-0">
                              <span className="text-[#14E9BC] font-['Inter:Semi_Bold',sans-serif] text-[14px]">
                                {inicialAutor}
                              </span>
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[14px]">
                                  {nomeAutor}
                                </span>
                                <span className="text-rise-fg-3 text-[12px] font-['Inter:Regular',sans-serif]">
                                  {formatarDataHora(comentario.criado_em)}
                                </span>
                                {comentario.editado && (
                                  <span className="text-rise-fg-4 text-[11px] font-['Inter:Regular',sans-serif]">
                                    (editado)
                                  </span>
                                )}
                              </div>
                              <TextoComMencoes
                                texto={comentario.conteudo}
                                alvos={alvosMencao}
                                className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[14px] whitespace-pre-wrap break-words"
                              />
                              <button
                                onClick={() => setReplyingTo(isReplying ? null : comentario.id)}
                                className="mt-2 flex items-center gap-1 text-rise-fg-4 hover:text-[#14E9BC] transition-colors text-[12px] font-['Inter:Medium',sans-serif]"
                              >
                                <Reply size={14} />
                                {isReplying ? "Cancelar" : "Responder"}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Input de resposta */}
                        {isReplying && (
                          <div className="ml-10 mt-2">
                            <div className="flex gap-2">
                              <div className="flex-1">
                                <CampoMencao
                                  value={replyTexts[comentario.id] || ""}
                                  onChange={(v) => setReplyTexts((prev) => ({ ...prev, [comentario.id]: v }))}
                                  alvos={alvosMencao}
                                  onSubmit={() => handleAdicionarResposta(comentario.id)}
                                  placeholder={`Respondendo a ${nomeAutor}...`}
                                  rows={2}
                                  disabled={enviandoResposta === comentario.id}
                                  className="w-full bg-rise-raised border border-[#14E9BC]/30 rounded-lg p-3 text-rise-fg text-[13px] focus:border-[#14E9BC] focus:outline-none resize-none"
                                />
                              </div>
                              <button
                                onClick={() => handleAdicionarResposta(comentario.id)}
                                disabled={!replyTexts[comentario.id]?.trim() || enviandoResposta === comentario.id}
                                className="bg-[#14E9BC] text-[#000] px-3 py-2 rounded-lg font-['Inter:Semi_Bold',sans-serif] text-[13px] flex items-center gap-1 hover:bg-[#12d4a8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed self-end"
                              >
                                {enviandoResposta === comentario.id ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <Send size={14} />
                                )}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Respostas aninhadas */}
                        {respostas.length > 0 && (
                          <div className="ml-10 mt-2 space-y-2 border-l-2 border-rise-line pl-4">
                            {respostas.map((resposta) => {
                              const nomeResposta = resposta.autor?.nome ?? "Usuário";
                              return (
                                <div key={resposta.id} className="bg-rise-surface rounded-lg p-3">
                                  <div className="flex items-start gap-2">
                                    <div className="w-6 h-6 rounded-full bg-[#6B8AFF]/20 flex items-center justify-center flex-shrink-0">
                                      <span className="text-[#6B8AFF] font-['Inter:Semi_Bold',sans-serif] text-[11px]">
                                        {nomeResposta.charAt(0).toUpperCase()}
                                      </span>
                                    </div>
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[13px]">
                                          {nomeResposta}
                                        </span>
                                        <span className="text-rise-fg-4 text-[11px] font-['Inter:Regular',sans-serif]">
                                          {formatarDataHora(resposta.criado_em)}
                                        </span>
                                      </div>
                                      <TextoComMencoes
                                        texto={resposta.conteudo}
                                        alvos={alvosMencao}
                                        className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[13px] whitespace-pre-wrap break-words"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-rise-fg-3 text-[14px] font-['Inter:Regular',sans-serif] text-center py-8">
                  Nenhum comentário ainda. Seja o primeiro a comentar!
                </p>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Detalhes */}
            <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
              <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-4">
                Detalhes
              </h2>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-rise-fg-2 text-[12px] font-['Inter:Medium',sans-serif] mb-2">
                    <User size={16} />
                    Responsável
                  </div>
                  <p className="font-['Inter:Regular',sans-serif] text-rise-fg text-[14px]">
                    {tarefa.responsavel?.nome ?? (
                      <span className="text-[#f59e0b]">Sem responsável</span>
                    )}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-rise-fg-2 text-[12px] font-['Inter:Medium',sans-serif] mb-2">
                    <Calendar size={16} />
                    Prazo
                  </div>
                  <p className="font-['Inter:Regular',sans-serif] text-rise-fg text-[14px]">
                    {tarefa.prazo ? formatarData(tarefa.prazo) : "—"}
                    {diasDeAtraso(tarefa) > 0 && (
                      <span className="ml-2 text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[#ec5d5e]/15 text-[#ec5d5e]">
                        Atrasada há {diasDeAtraso(tarefa)} {diasDeAtraso(tarefa) === 1 ? "dia" : "dias"}
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-rise-fg-2 text-[12px] font-['Inter:Medium',sans-serif] mb-2">
                    <Clock size={16} />
                    Data de Criação
                  </div>
                  <p className="font-['Inter:Regular',sans-serif] text-rise-fg text-[14px]">
                    {formatarData(tarefa.criado_em)}
                  </p>
                </div>
                {tarefa.visibilidade && (
                  <div>
                    <div className="flex items-center gap-2 text-rise-fg-2 text-[12px] font-['Inter:Medium',sans-serif] mb-2">
                      <Eye size={16} />
                      Visibilidade
                    </div>
                    <p className="font-['Inter:Regular',sans-serif] text-rise-fg text-[14px] capitalize">
                      {tarefa.visibilidade === "publica"
                        ? "Pública"
                        : tarefa.visibilidade === "departamento"
                        ? "Departamento"
                        : "Pessoal"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <HistoricoTarefa tarefaId={tarefa.id} versao={versaoHistorico} />

            {/* Progresso */}
            {tarefa.progresso !== undefined && (
              <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
                <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-4">
                  Progresso
                </h2>
                <div className="mb-2">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-rise-fg-2 text-[12px] font-['Inter:Regular',sans-serif]">
                      Conclusão
                    </span>
                    <span className="text-[#14E9BC] text-[16px] font-['Inter:Semi_Bold',sans-serif]">
                      {tarefa.progresso}%
                    </span>
                  </div>
                  <div className="w-full bg-rise-raised rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[#14E9BC] h-full rounded-full transition-all duration-500"
                      style={{ width: `${tarefa.progresso}%` }}
                    />
                  </div>
                </div>
                {totalSubtarefas > 0 && (
                  <p className="text-rise-fg-3 text-[12px] font-['Inter:Regular',sans-serif] mt-3">
                    {subtarefasConcluidas} de {totalSubtarefas} subtarefas concluídas
                  </p>
                )}
              </div>
            )}

            {/* Ações Rápidas */}
            <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
              <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-4">
                Ações
              </h2>
              <div className="space-y-2">
                <button className="w-full bg-rise-raised border border-rise-line text-rise-fg px-4 py-3 rounded-lg font-['Inter:Medium',sans-serif] text-[14px] flex items-center gap-2 hover:bg-rise-subtle transition-colors">
                  <Paperclip size={16} />
                  Adicionar Anexo
                </button>
                {podeExcluir && <button
                  onClick={handleExcluirTarefa}
                  disabled={excluindo}
                  className="w-full bg-rise-raised border border-[#ff6b6b] text-[#ff6b6b] px-4 py-3 rounded-lg font-['Inter:Medium',sans-serif] text-[14px] flex items-center gap-2 hover:bg-[#ff6b6b]/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 size={16} />
                  {excluindo ? "Excluindo..." : "Excluir Tarefa"}
                </button>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
