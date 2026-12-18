import { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router";
import {
  getOkrs, deletarOkr, getKrSnapshots, fazerCheckin, podeFazerCheckin,
  getOkrComentarios, criarOkrComentario, excluirOkrComentario,
  type OkrDB, type KrSnapshotDB, type Confianca, type OkrComentarioDB,
} from "../../lib/services/okrs";
import { EvolucaoKR } from "../components/okrs/EvolucaoKR";
import { HistoricoCheckins, CONFIANCA } from "../components/okrs/HistoricoCheckins";
import { CampoMencao, TextoComMencoes } from "../components/common/CampoMencao";
import { extrairMencoes, type AlvoMencao } from "../../lib/mencoes";
import { paraData } from "../../lib/format";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ArrowLeft, Target, Calendar, User, Trash2, MessageCircle, Send } from "lucide-react";

interface CheckinEmEdicao {
  krId: string;
  valor: string;
  confianca: Confianca | null;
  comentario: string;
}

function msgErro(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "erro desconhecido";
}

export default function OKRDetail() {
  const { id } = useParams();
  const [okr, setOkr] = useState<OkrDB | null>(null);
  const [dept, setDept] = useState<DepartamentoDB | null>(null);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkin, setCheckin] = useState<CheckinEmEdicao | null>(null);
  const [erroCheckin, setErroCheckin] = useState<string | null>(null);
  const [salvandoKr, setSalvandoKr] = useState(false);
  const [snapshots, setSnapshots] = useState<KrSnapshotDB[]>([]);
  const [podeCheckin, setPodeCheckin] = useState(false);
  const [comentarios, setComentarios] = useState<OkrComentarioDB[]>([]);
  const [novoComentario, setNovoComentario] = useState("");
  const [enviandoComentario, setEnviandoComentario] = useState(false);
  const { usuario } = useAuth();
  const { toast } = useToast();

  const alvosMencao = useMemo<AlvoMencao[]>(
    () => [
      ...usuarios.map((u) => ({ tipo: "usuario" as const, id: u.id, nome: u.nome })),
      ...departamentos.map((d) => ({ tipo: "departamento" as const, id: d.id, nome: d.nome })),
    ],
    [usuarios, departamentos],
  );

  const recarregarSnapshots = (krIds: string[]) =>
    getKrSnapshots(krIds).then(setSnapshots).catch(console.error);

  useEffect(() => {
    if (!id) return;
    Promise.all([getOkrs(), getDepartamentos()])
      .then(([okrs, depts]) => {
        const found = okrs.find((o) => o.id === id) ?? null;
        setOkr(found);
        setDepartamentos(depts);
        if (found) setDept(depts.find((d) => d.id === found.departamento_id) ?? null);
        // Histórico, comentários e pessoas são complementares: se falharem, a página continua funcionando
        recarregarSnapshots((found?.key_results ?? []).map((kr) => kr.id));
        if (found) getOkrComentarios(found.id).then(setComentarios).catch(console.error);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
    getUsuarios().then(setUsuarios).catch(console.error);
  }, [id]);

  useEffect(() => {
    if (!usuario?.id || !okr?.id) return;
    podeFazerCheckin(usuario.id, okr.id).then(setPodeCheckin);
  }, [usuario?.id, okr?.id]);

  const handleSalvarCheckin = async () => {
    if (!checkin || !okr) return;
    const valor = Number(checkin.valor.replace(",", "."));
    if (checkin.valor.trim() === "" || !Number.isFinite(valor) || valor < 0) {
      setErroCheckin("Informe um valor válido");
      return;
    }
    if (!checkin.confianca) {
      setErroCheckin("Escolha a confiança em bater a meta");
      return;
    }
    setErroCheckin(null);
    setSalvandoKr(true);
    try {
      await fazerCheckin({
        kr_id: checkin.krId,
        valor,
        confianca: checkin.confianca,
        comentario: checkin.comentario.trim() || undefined,
      });
      // Recarrega o OKR (progresso e status são calculados no banco) e o histórico
      const okrs = await getOkrs();
      const atualizado = okrs.find((o) => o.id === okr.id);
      if (atualizado) setOkr(atualizado);
      await recarregarSnapshots((atualizado?.key_results ?? okr.key_results ?? []).map((kr) => kr.id));
      setCheckin(null);
      toast("Check-in registrado", "success");
    } catch (err) {
      setErroCheckin(`Não foi possível registrar: ${msgErro(err)}`);
    } finally {
      setSalvandoKr(false);
    }
  };

  const handleEnviarComentario = async () => {
    if (!okr || !novoComentario.trim() || enviandoComentario) return;
    setEnviandoComentario(true);
    try {
      const novo = await criarOkrComentario({
        okr_id: okr.id,
        conteudo: novoComentario.trim(),
        ...extrairMencoes(novoComentario, alvosMencao),
      });
      setComentarios((prev) => [...prev, novo]);
      setNovoComentario("");
    } catch (err) {
      toast(`Não foi possível comentar: ${msgErro(err)}`, "error");
    } finally {
      setEnviandoComentario(false);
    }
  };

  const handleExcluirComentario = async (c: OkrComentarioDB) => {
    if (!window.confirm("Excluir este comentário?")) return;
    try {
      await excluirOkrComentario(c.id);
      setComentarios((prev) => prev.filter((x) => x.id !== c.id));
    } catch (err) {
      toast(`Não foi possível excluir: ${msgErro(err)}`, "error");
    }
  };

  const handleExcluir = async () => {
    if (!okr) return;
    if (!window.confirm("Tem certeza que deseja excluir este OKR? Esta ação não pode ser desfeita.")) return;
    try {
      await deletarOkr(okr.id);
      window.history.back();
    } catch (err) {
      console.error("Erro ao excluir OKR:", err);
    }
  };

  const getStatusColor = (progresso: number) => {
    if (progresso >= 80) return "#28d939";
    if (progresso >= 50) return "#f59e0b";
    return "#ec5d5e";
  };

  const getStatusLabel = (progresso: number) => {
    if (progresso >= 80) return "No Caminho";
    if (progresso >= 50) return "Atenção";
    return "Em Risco";
  };

  const formatarData = (data: string | null) => {
    if (!data) return "—";
    return paraData(data).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2">Carregando...</p>
      </div>
    );
  }

  if (!okr) {
    return (
      <div className="min-h-screen bg-rise-bg p-8 flex items-center justify-center">
        <p className="text-rise-fg-2 text-[18px]">OKR não encontrado</p>
      </div>
    );
  }

  const cor = dept?.cor ?? "#14E9BC";

  return (
    <div className="min-h-screen bg-rise-bg p-8">
      <div className="max-w-[900px] mx-auto">
        {/* Back */}
        <Link
          to="/okrs"
          className="flex items-center gap-2 text-[#14E9BC] hover:underline mb-6 font-['Inter:Medium',sans-serif] text-[14px]"
        >
          <ArrowLeft size={16} />
          Voltar para OKRs
        </Link>

        {/* Header */}
        <div className="bg-rise-surface border border-rise-line rounded-lg p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-start gap-4 flex-1">
              <div
                className="w-14 h-14 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: `${cor}20`, color: cor }}
              >
                <Target size={28} />
              </div>
              <div className="flex-1">
                <h1 className="font-['Inter:Bold',sans-serif] text-rise-fg text-[28px] mb-2">
                  {okr.titulo}
                </h1>
                <div className="flex items-center gap-4 flex-wrap text-[14px] text-rise-fg-2">
                  {dept && (
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: cor }} />
                      <span>{dept.nome}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar size={14} />
                    <span>{okr.periodo}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User size={14} />
                    <span>{okr.responsavel?.nome ?? "—"}</span>
                  </div>
                  {(okr.data_inicio || okr.data_fim) && (
                    <span className="text-rise-fg-4">
                      {formatarData(okr.data_inicio)} — {formatarData(okr.data_fim)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={handleExcluir}
              className="text-rise-fg-2 hover:text-[#ec5d5e] transition-colors p-2 ml-4"
              title="Excluir OKR"
            >
              <Trash2 size={20} />
            </button>
          </div>

          {/* Progresso geral */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-rise-fg-2 text-[14px] font-['Inter:Medium',sans-serif]">
                Progresso Geral
              </span>
              <div className="flex items-center gap-3">
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-['Inter:Medium',sans-serif]"
                  style={{
                    backgroundColor: `${getStatusColor(okr.progresso)}20`,
                    color: getStatusColor(okr.progresso),
                  }}
                >
                  {getStatusLabel(okr.progresso)}
                </span>
                <span className="text-rise-fg text-[28px] font-['Inter:Bold',sans-serif]">
                  {okr.progresso}%
                </span>
              </div>
            </div>
            <div className="w-full bg-rise-raised rounded-full h-3">
              <div
                className="h-3 rounded-full transition-all duration-500"
                style={{ width: `${okr.progresso}%`, backgroundColor: cor }}
              />
            </div>
          </div>
        </div>

        {/* Key Results */}
        <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
          <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg text-[18px] mb-6 uppercase tracking-wider text-[14px]">
            Key Results
          </h2>
          <div className="space-y-6">
            {(okr.key_results ?? []).map((kr) => {
              const isEditingThis = checkin?.krId === kr.id;
              const statusColor = getStatusColor(kr.progresso);
              return (
                <div key={kr.id} className="border-l-2 pl-5 py-1" style={{ borderColor: cor }}>
                  <div className="flex items-start justify-between mb-1">
                    <p className="font-['Inter:Medium',sans-serif] text-rise-fg text-[15px] flex-1 pr-4">
                      {kr.descricao}
                    </p>
                    <span
                      className="text-[18px] font-['Inter:Bold',sans-serif] whitespace-nowrap"
                      style={{ color: statusColor }}
                    >
                      {kr.progresso}%
                    </span>
                  </div>
                  {kr.metrica && (
                    <p className="text-rise-fg-4 text-[12px] mb-2 font-['Inter:Regular',sans-serif]">
                      {kr.metrica}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex-1 bg-rise-raised rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all duration-500"
                        style={{ width: `${kr.progresso}%`, backgroundColor: statusColor }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-rise-fg-2 text-[13px] font-['Inter:Regular',sans-serif]">
                      {kr.valor_atual.toLocaleString("pt-BR")} / {kr.valor_meta.toLocaleString("pt-BR")} {kr.unidade}
                    </p>
                  </div>
                  <EvolucaoKR
                    pontos={snapshots.filter((p) => p.kr_id === kr.id)}
                    meta={kr.valor_meta}
                    cor={statusColor}
                    unidade={kr.unidade}
                  />
                  <HistoricoCheckins
                    pontos={snapshots.filter((p) => p.kr_id === kr.id)}
                    unidade={kr.unidade}
                  />
                  {isEditingThis ? (
                    <div className="mt-3 bg-rise-raised border border-rise-line rounded-lg p-4 space-y-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-rise-fg-2 text-[13px]">Valor atual</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          value={checkin.valor}
                          onChange={(e) => setCheckin({ ...checkin, valor: e.target.value })}
                          className="w-32 bg-rise-surface border border-rise-line rounded px-3 py-1.5 text-rise-fg text-[13px] focus:border-[#14E9BC] focus:outline-none"
                          autoFocus
                        />
                        <span className="text-rise-fg-2 text-[12px]">/ {kr.valor_meta.toLocaleString("pt-BR")} {kr.unidade}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-rise-fg-2 text-[13px]">Confiança em bater a meta</span>
                        {(Object.keys(CONFIANCA) as Confianca[]).map((c) => {
                          const ativo = checkin.confianca === c;
                          const { cor } = CONFIANCA[c];
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setCheckin({ ...checkin, confianca: c })}
                              className="px-3 py-1 rounded-full text-[12px] font-semibold border transition-colors"
                              style={{
                                borderColor: ativo ? cor : "transparent",
                                backgroundColor: `${cor}${ativo ? "30" : "15"}`,
                                color: cor,
                              }}
                            >
                              {c === "alta" ? "Alta" : c === "media" ? "Média" : "Baixa"}
                            </button>
                          );
                        })}
                      </div>
                      <textarea
                        rows={2}
                        maxLength={2000}
                        placeholder="O que mudou? Algum bloqueio? (opcional)"
                        value={checkin.comentario}
                        onChange={(e) => setCheckin({ ...checkin, comentario: e.target.value })}
                        className="w-full bg-rise-surface border border-rise-line rounded px-3 py-2 text-rise-fg text-[13px] focus:border-[#14E9BC] focus:outline-none resize-none"
                      />
                      {erroCheckin && <p className="text-[#ec5d5e] text-[12px]">{erroCheckin}</p>}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleSalvarCheckin}
                          disabled={salvandoKr}
                          className="bg-[#14E9BC] text-[#000] px-3 py-1.5 rounded text-[13px] font-semibold hover:bg-[#12d4a8] transition-colors disabled:opacity-50"
                        >
                          {salvandoKr ? "Salvando..." : "Registrar check-in"}
                        </button>
                        <button
                          onClick={() => { setCheckin(null); setErroCheckin(null); }}
                          className="text-rise-fg-2 hover:text-rise-fg px-2 py-1.5 text-[13px] transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : podeCheckin ? (
                    <button
                      onClick={() => {
                        setErroCheckin(null);
                        setCheckin({ krId: kr.id, valor: String(kr.valor_atual), confianca: null, comentario: "" });
                      }}
                      className="mt-2 text-[#14E9BC] text-[12px] font-['Inter:Medium',sans-serif] hover:underline"
                    >
                      Fazer check-in
                    </button>
                  ) : null}
                </div>
              );
            })}
            {(okr.key_results ?? []).length === 0 && (
              <p className="text-rise-fg-4 text-[14px] font-['Inter:Regular',sans-serif]">
                Nenhum Key Result cadastrado.
              </p>
            )}
          </div>
        </div>

        {/* Comentários */}
        <div className="bg-rise-surface border border-rise-line rounded-lg p-6 mt-6">
          <h2 className="font-['Inter:Semi_Bold',sans-serif] text-rise-fg mb-4 uppercase tracking-wider text-[14px] flex items-center gap-2">
            <MessageCircle size={16} /> Comentários
            {comentarios.length > 0 && <span className="text-rise-fg-4 normal-case">({comentarios.length})</span>}
          </h2>

          <div className="space-y-4 mb-5">
            {comentarios.length === 0 && (
              <p className="text-rise-fg-4 text-[13px]">
                Nenhum comentário ainda. Use @ para chamar uma pessoa ou um departamento.
              </p>
            )}
            {comentarios.map((c) => (
              <div key={c.id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-rise-raised flex items-center justify-center text-rise-fg-2 text-[12px] font-semibold flex-shrink-0">
                  {(c.autor?.nome ?? "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-[12px] text-rise-fg-4">
                    <span className="text-rise-fg text-[13px] font-medium">{c.autor?.nome ?? "Alguém"}</span>
                    <span>
                      {new Date(c.criado_em).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {c.autor_id === usuario?.id && (
                      <button
                        type="button"
                        onClick={() => handleExcluirComentario(c)}
                        className="ml-auto text-rise-fg-4 hover:text-[#ec5d5e]"
                        title="Excluir comentário"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <TextoComMencoes
                    texto={c.conteudo}
                    alvos={alvosMencao}
                    className="text-rise-fg-2 text-[14px] whitespace-pre-wrap break-words mt-0.5"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <CampoMencao
              value={novoComentario}
              onChange={setNovoComentario}
              alvos={alvosMencao}
              onSubmit={handleEnviarComentario}
              placeholder="Escreva um comentário... use @ para mencionar"
              rows={2}
              disabled={enviandoComentario}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleEnviarComentario}
                disabled={!novoComentario.trim() || enviandoComentario}
                className="flex items-center gap-2 bg-[#14E9BC] text-[#000] px-4 py-2 rounded-lg text-[13px] font-semibold hover:bg-[#12d4a8] disabled:opacity-50"
              >
                <Send size={14} /> {enviandoComentario ? "Enviando..." : "Comentar"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
