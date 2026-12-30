import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Mail, MessageCircle, Phone, Send, UserCheck } from "lucide-react";
import { Modal } from "../common/Modal";
import { Badge } from "../common/Badge";
import { Button } from "../common/Button";
import { Input, Select, TextArea } from "../common/FormFields";
import { AvatarIniciais } from "../common/AvatarIniciais";
import { useToast } from "../../context/ToastContext";
import {
  anotar, atualizarLead, converterLead, obterLead, listarEventos, listarNotas, mensagemErroLead,
  type EventoLead, type LeadDB, type NotaLead,
} from "../../../lib/services/leads";
import {
  DESTINOS, ehLink, etapaInfo, etapasPermitidas, linkCurto, linkWhatsApp, rotuloCampo, textoCampo,
  type ClassificacaoPipeline, type DestinoLead, type EtapaLead,
} from "../../../lib/leads";

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function PainelLead({
  lead, origem, podeTrabalhar, isAdmin, responsaveis, eu, onMudou, onFechar,
}: {
  lead: LeadDB;
  origem: string;
  podeTrabalhar: boolean;
  isAdmin: boolean;
  responsaveis: { id: string; nome: string }[];
  eu: string;
  onMudou: (l: LeadDB) => void;
  onFechar: () => void;
}) {
  const toast = useToast();
  const [notas, setNotas] = useState<NotaLead[]>([]);
  const [eventos, setEventos] = useState<EventoLead[]>([]);
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [convertendo, setConvertendo] = useState(false);
  const [destino, setDestino] = useState<DestinoLead | "">("");
  const [produto, setProduto] = useState(origem);
  const [classificacao, setClassificacao] = useState<ClassificacaoPipeline>("originador");

  const recarregar = () =>
    Promise.all([listarNotas(lead.id), listarEventos(lead.id)])
      .then(([n, e]) => { setNotas(n); setEventos(e); })
      .catch(() => {});
  useEffect(() => { recarregar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [lead.id]);

  const aplicar = async (m: Parameters<typeof atualizarLead>[1], msg: string) => {
    setSalvando(true);
    try {
      onMudou(await atualizarLead(lead.id, m));
      await recarregar();
      toast.success(msg);
      return true;
    } catch (e) {
      toast.error(mensagemErroLead(e));
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const nomePessoa = (id: string | null) => (id ? (id === eu ? "você" : responsaveis.find((r) => r.id === id)?.nome ?? "alguém") : "ninguém");
  const descreverEvento = (ev: EventoLead) => {
    switch (ev.tipo) {
      case "entrou": return `entrou pela origem ${origem}`;
      case "etapa": return ev.de === "convertido"
        ? `desfez a conversão e moveu para ${etapaInfo(ev.para as EtapaLead).rotulo}`
        : `mudou para ${etapaInfo(ev.para as EtapaLead).rotulo}`;
      case "convertido": return "converteu para o Comercial";
      case "responsavel": return ev.para ? `atribuiu a ${nomePessoa(ev.para)}` : "removeu o responsável";
    }
  };

  const info = etapaInfo(lead.etapa);
  const wa = linkWhatsApp(lead.telefone);
  const extras = Object.entries(lead.dados ?? {}).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "");

  return (
    <Modal isOpen onClose={onFechar} size="lg" title={lead.nome || lead.email || lead.telefone || `Lead #${lead.numero}`}
      description={`#${lead.numero} · ${origem} · chegou em ${dataHora(lead.criado_em)}`}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-6 min-w-0">
          {/* Contato */}
          <div className="flex flex-wrap gap-2">
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-rise-line-3 text-[13px] text-rise-fg hover:bg-rise-hover">
                <Mail size={14} /> {lead.email}
              </a>
            )}
            {lead.telefone && (
              <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-rise-line-3 text-[13px] text-rise-fg">
                <Phone size={14} /> {lead.telefone}
              </span>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-ok-bd bg-ok-bg text-ok-tx text-[13px] font-semibold hover:opacity-90">
                <MessageCircle size={14} /> WhatsApp
              </a>
            )}
          </div>

          {/* Dados recebidos */}
          <section>
            <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mb-2">Dados recebidos</h3>
            {extras.length === 0 ? (
              <p className="text-rise-fg-3 text-[13px]">Nenhum dado extra.</p>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-[minmax(110px,180px)_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[13px] rounded-[10px] border border-rise-line p-3">
                {extras.map(([k, v]) => {
                  const texto = textoCampo(v);
                  return (
                    <div key={k} className="contents">
                      <dt className="text-rise-fg-3 min-w-0 [overflow-wrap:anywhere]" title={k}>{rotuloCampo(k)}</dt>
                      <dd className="text-rise-fg min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
                        {ehLink(texto) ? (
                          <a href={texto.trim()} target="_blank" rel="noopener noreferrer" title={texto} className="text-brand hover:underline inline-flex items-center gap-1 max-w-full">
                            <span className="truncate">{linkCurto(texto)}</span>
                            <ExternalLink size={12} className="flex-shrink-0" />
                          </a>
                        ) : texto}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </section>

          {/* Notas */}
          <section>
            <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mb-2">Notas da equipe</h3>
            {notas.length > 0 && (
              <ul className="flex flex-col gap-3 mb-3">
                {notas.map((n) => (
                  <li key={n.id} className="flex gap-2.5">
                    <AvatarIniciais nome={n.autor?.nome} tamanho="sm" />
                    <div className="min-w-0">
                      <p className="text-[12px] text-rise-fg-3"><span className="text-rise-fg font-semibold">{n.autor_id === eu ? "Você" : n.autor?.nome}</span> · {dataHora(n.criado_em)}</p>
                      <p className="text-rise-fg text-[13px] whitespace-pre-wrap break-words">{n.conteudo}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {podeTrabalhar && (
              <div className="flex flex-col gap-2">
                <TextArea aria-label="Nova nota" rows={2} maxLength={4000} placeholder="Ex.: liguei, pediu retorno na sexta." value={texto} onChange={(e) => setTexto(e.target.value)} />
                <div className="flex justify-end">
                  <Button size="sm" disabled={!texto.trim()} onClick={async () => {
                    try { const n = await anotar(lead.id, texto); setNotas((l) => [...l, n]); setTexto(""); }
                    catch (e) { toast.error(mensagemErroLead(e)); }
                  }}>
                    <Send size={14} /> Anotar
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Lateral */}
        <aside className="flex flex-col gap-5 min-w-0">
          <div className="flex flex-col gap-2">
            <span className="text-rise-fg-3 text-[12px]">Etapa</span>
            <div><Badge variant={info.tom}>{info.rotulo}</Badge></div>
            {lead.etapa === "recusado" && lead.motivo_recusa && <p className="text-rise-fg-2 text-[13px]">Motivo: {lead.motivo_recusa}</p>}
          </div>

          {lead.etapa === "convertido" && (
            <div className="rounded-[10px] border border-ok-bd bg-ok-bg p-3 text-[13px] text-ok-tx">
              Convertido em {lead.convertido_em ? dataHora(lead.convertido_em) : "—"}
              {lead.destino && <> para <strong>{DESTINOS[lead.destino].rotulo}</strong></>}.
              <Link to={lead.destino ? DESTINOS[lead.destino].link : "/departamentos/comercial"} className="mt-1 flex items-center gap-1 font-semibold hover:underline">
                <ExternalLink size={13} /> Ver no Comercial
              </Link>
            </div>
          )}

          {podeTrabalhar && (lead.etapa !== "convertido" || isAdmin) && !convertendo && (
            <>
              {!recusando ? (
                <div className="flex flex-col gap-2">
                  <Select
                    label={lead.etapa === "convertido" ? "Reabrir lead (admin)" : "Mover para"}
                    value=""
                    disabled={salvando}
                    onChange={(e) => {
                      const v = e.target.value as EtapaLead;
                      if (!v) return;
                      if (lead.etapa === "convertido" && !window.confirm(
                        "Desfazer a conversão deste lead? O que foi criado no Comercial continua lá — remova por lá, se precisar.",
                      )) return;
                      if (v === "recusado") { setRecusando(true); return; }
                      aplicar({ etapa: v, motivo_recusa: null }, `Etapa: ${etapaInfo(v).rotulo}`);
                    }}
                    options={[{ value: "", label: "Escolha a etapa" }, ...etapasPermitidas(lead.etapa, isAdmin).map((e) => ({ value: e, label: etapaInfo(e).rotulo }))]}
                  />
                  {lead.etapa !== "recusado" && lead.etapa !== "convertido" && (
                    <Button disabled={salvando} onClick={() => { setDestino(""); setProduto(origem); setConvertendo(true); }}>
                      <UserCheck size={15} /> Converter
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <TextArea label="Motivo da recusa" required rows={3} maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => { setRecusando(false); setMotivo(""); }}>Cancelar</Button>
                    <Button size="sm" variant="danger" disabled={!motivo.trim()} loading={salvando}
                      onClick={async () => { if (await aplicar({ etapa: "recusado", motivo_recusa: motivo.trim() }, "Lead recusado")) { setRecusando(false); setMotivo(""); } }}>
                      Recusar lead
                    </Button>
                  </div>
                </div>
              )}

              {lead.etapa !== "convertido" && (
                <Select
                  label="Responsável"
                  value={lead.responsavel_id ?? ""}
                  disabled={salvando}
                  onChange={(e) => aplicar({ responsavel_id: e.target.value || null }, e.target.value ? "Responsável definido" : "Responsável removido")}
                  options={[{ value: "", label: "Ninguém" }, ...responsaveis.map((r) => ({ value: r.id, label: r.id === eu ? `${r.nome} (você)` : r.nome }))]}
                />
              )}
            </>
          )}

          {convertendo && (
            <div className="flex flex-col gap-3 rounded-[10px] border border-rise-line-3 p-3">
              <Select
                label="Para onde vai no Comercial?"
                required
                value={destino}
                disabled={salvando}
                onChange={(e) => {
                  const d = e.target.value as DestinoLead | "";
                  setDestino(d);
                  if (d && DESTINOS[d].classificacao) setClassificacao(DESTINOS[d].classificacao!);
                }}
                helperText={destino ? DESTINOS[destino].descricao : undefined}
                options={[
                  { value: "", label: "Escolha o pipeline" },
                  ...(Object.keys(DESTINOS) as DestinoLead[]).map((d) => ({ value: d, label: DESTINOS[d].rotulo })),
                ]}
              />
              {destino && DESTINOS[destino].pipeline && (
                <>
                  <Input label="Produto" maxLength={200} value={produto} onChange={(e) => setProduto(e.target.value)} placeholder="Ex.: FIDC" />
                  <Select
                    label="Classificação"
                    value={classificacao}
                    disabled={salvando}
                    onChange={(e) => setClassificacao(e.target.value as ClassificacaoPipeline)}
                    options={[
                      { value: "originador", label: "Originador" },
                      { value: "distribuidor", label: "Distribuidor" },
                      { value: "infra_outros", label: "Infra / Outros" },
                    ]}
                  />
                </>
              )}
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={salvando} onClick={() => setConvertendo(false)}>Cancelar</Button>
                <Button size="sm" disabled={!destino} loading={salvando} onClick={async () => {
                  if (!destino) return;
                  setSalvando(true);
                  try {
                    await converterLead(lead.id, destino, DESTINOS[destino].pipeline ? { produto, classificacao } : undefined);
                    onMudou(await obterLead(lead.id));
                    await recarregar();
                    setConvertendo(false);
                    toast.success(`Lead convertido: ${DESTINOS[destino].rotulo}`);
                  } catch (e) { toast.error(mensagemErroLead(e)); }
                  finally { setSalvando(false); }
                }}>
                  <UserCheck size={14} /> Converter
                </Button>
              </div>
            </div>
          )}
          {!podeTrabalhar && (
            <p className="text-rise-fg-3 text-[12px]">Você pode ver este lead, mas só gestores e membros do Comercial ou do Marketing trabalham nele.</p>
          )}

          <div>
            <span className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em]">Histórico</span>
            <ol className="mt-2 flex flex-col gap-2.5">
              {eventos.map((ev) => (
                <li key={ev.id} className="text-[12px]">
                  <span className="text-rise-fg font-medium">{ev.autor_id ? (ev.autor_id === eu ? "Você" : ev.autor?.nome ?? "Alguém") : "Sistema"}</span>{" "}
                  <span className="text-rise-fg-2">{descreverEvento(ev)}</span>
                  <span className="block text-rise-fg-3">{dataHora(ev.criado_em)}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </Modal>
  );
}

