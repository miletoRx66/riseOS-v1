import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Rocket, Trash2 } from "lucide-react";
import { Painel, Kpis, Kpi } from "../common/Pagina";
import { Badge } from "../common/Badge";
import { Button } from "../common/Button";
import { Modal } from "../common/Modal";
import { Alert } from "../common/Alert";
import { Skeleton } from "../common/Loading";
import { Input, Select, TextArea } from "../common/FormFields";
import { useToast } from "../../context/ToastContext";
import {
  STATUS_RELEASE, dataNoCalendario, diasDaSemana, diasEntre, estaAtrasada, gradeDoMes, indicadoresReleases, isoLocal,
  porDia, textoDuracao, type StatusRelease,
} from "../../../lib/releases";
import {
  atualizarRelease, criarRelease, excluirRelease, listarReleases, mensagemErroRelease,
  type ReleaseDB, type ReleaseInput,
} from "../../../lib/services/releases";

const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const dataCurta = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
};
const dataLonga = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};

/** Release no calendário (chip clicável). */
function Chip({ r, hoje, onAbrir, compacto = false }: { r: ReleaseDB; hoje: string; onAbrir: (r: ReleaseDB) => void; compacto?: boolean }) {
  const st = STATUS_RELEASE[r.status];
  const atrasada = estaAtrasada(r, hoje);
  return (
    <button
      type="button"
      onClick={() => onAbrir(r)}
      title={`${r.nome} · ${atrasada ? "Atrasada" : st.rotulo}`}
      className={`w-full text-left flex items-center gap-1.5 rounded-[6px] border border-rise-line bg-rise-bg hover:border-brand transition-colors ${compacto ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1.5 text-[12px]"}`}
    >
      <span className="size-2 rounded-full flex-shrink-0" style={{ backgroundColor: atrasada ? "var(--rise-neg)" : st.cor }} aria-hidden />
      <span className={`truncate text-rise-fg ${r.status === "entregue" ? "" : "font-medium"}`}>{r.nome}</span>
    </button>
  );
}

const VAZIO: ReleaseInput = { nome: "", descricao: "", inicio: null, entrega_prevista: "", entrega_real: null, status: "planejada" };

export function ReleasesDepartamento({ departamentoId, podeEditar }: { departamentoId: string; podeEditar: boolean }) {
  const toast = useToast();
  const hoje = isoLocal(new Date());
  const [releases, setReleases] = useState<ReleaseDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [mes, setMes] = useState(() => ({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) }));
  const [aberta, setAberta] = useState<ReleaseDB | null>(null);
  const [form, setForm] = useState<(ReleaseInput & { id?: string }) | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = () =>
    listarReleases(departamentoId)
      .then((r) => { setReleases(r); setErro(null); })
      .catch((e) => setErro(mensagemErroRelease(e)))
      .finally(() => setCarregando(false));
  useEffect(() => { carregar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [departamentoId]);

  const k = useMemo(() => indicadoresReleases(releases, hoje), [releases, hoje]);
  const mapa = useMemo(() => porDia(releases), [releases]);
  const semana = diasDaSemana(hoje);
  const grade = gradeDoMes(mes.ano, mes.mes);
  const prefixoMes = `${mes.ano}-${String(mes.mes).padStart(2, "0")}`;
  const doMes = releases
    .filter((r) => dataNoCalendario(r).startsWith(prefixoMes))
    .sort((a, b) => dataNoCalendario(a).localeCompare(dataNoCalendario(b)));
  const daSemana = releases.filter((r) => semana.includes(dataNoCalendario(r)));

  const mudarMes = (delta: number) =>
    setMes(({ ano, mes: m }) => {
      const t = ano * 12 + (m - 1) + delta;
      return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
    });

  const salvar = async () => {
    if (!form) return;
    setSalvando(true);
    try {
      const dados: ReleaseInput = {
        nome: form.nome.trim(),
        descricao: form.descricao?.trim() || null,
        inicio: form.inicio || null,
        entrega_prevista: form.entrega_prevista,
        entrega_real: form.status === "entregue" ? form.entrega_real || null : null,
        status: form.status,
      };
      if (form.id) await atualizarRelease(form.id, dados);
      else await criarRelease(departamentoId, dados);
      await carregar();
      toast.success(form.id ? "Release atualizada" : "Release criada");
      setForm(null);
      setAberta(null);
    } catch (e) {
      toast.error(mensagemErroRelease(e));
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async (r: ReleaseDB) => {
    if (!window.confirm(`Excluir a release "${r.nome}"? Isso não pode ser desfeito.`)) return;
    try {
      await excluirRelease(r.id);
      await carregar();
      setAberta(null);
      toast.success("Release excluída");
    } catch (e) {
      toast.error(mensagemErroRelease(e));
    }
  };

  const formValido = !!form && form.nome.trim().length >= 2 && !!form.entrega_prevista
    && (form.status !== "entregue" || !!form.entrega_real);

  return (
    <div className="flex flex-col gap-4 mb-8">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-semibold text-rise-fg text-[17px] leading-snug flex items-center gap-2">
          <Rocket size={20} /> Releases
        </h2>
        {podeEditar && (
          <Button size="sm" onClick={() => setForm({ ...VAZIO, inicio: hoje })}>
            <Plus size={15} /> Nova release
          </Button>
        )}
      </div>

      {erro && <Alert tone="error" title="Não foi possível carregar as releases.">{erro}</Alert>}

      <Kpis colunas={5}>
        <Kpi rotulo="Releases" valor={k.total} apoio={`${k.entreguesNoAno} entregues em ${hoje.slice(0, 4)}`} carregando={carregando} />
        <Kpi rotulo="Velocidade média" valor={k.velocidadeMediaDias === null ? "—" : `${k.velocidadeMediaDias} dias`}
          apoio={k.velocidadeMediaDias === null ? "Do início à entrega real" : `≈ ${textoDuracao(k.velocidadeMediaDias).replace(/^.*\(|\)$/g, "")} do início à entrega`}
          carregando={carregando} />
        <Kpi rotulo="Entregues no prazo" valor={k.pontualidade === null ? "—" : `${k.pontualidade}%`}
          apoio={`${k.entregues} entregue${k.entregues === 1 ? "" : "s"} no total`} carregando={carregando} />
        <Kpi rotulo="Em desenvolvimento" valor={k.emDesenvolvimento}
          apoio={k.atrasadas ? `${k.atrasadas} atrasada${k.atrasadas === 1 ? "" : "s"}` : "Nenhuma atrasada"}
          tom={k.atrasadas ? "neg" : undefined} carregando={carregando} />
        <Kpi rotulo="Próxima entrega" valor={k.proxima ? dataCurta(k.proxima.entrega_prevista) : "—"}
          apoio={k.proxima?.nome ?? "Nada planejado"} carregando={carregando} />
      </Kpis>

      {/* Semana atual */}
      <Painel titulo={<><CalendarDays size={16} /> Esta semana</>}
        descricao={`${dataCurta(semana[0])} a ${dataCurta(semana[6])}${daSemana.length ? ` · ${daSemana.length} release${daSemana.length === 1 ? "" : "s"}` : ""}`}>
        {carregando ? <Skeleton className="h-20" /> : (
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {semana.map((d, i) => {
              const lista = mapa.get(d) ?? [];
              const ehHoje = d === hoje;
              return (
                <div key={d} className={`rounded-[10px] border p-2 min-h-[72px] flex flex-col gap-1.5 ${ehHoje ? "border-brand bg-brand/5" : "border-rise-line"} ${lista.length === 0 ? "max-sm:hidden" : ""}`}>
                  <span className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${ehHoje ? "text-brand" : "text-rise-fg-3"}`}>
                    {DIAS_SEMANA[i]} {dataCurta(d)}
                  </span>
                  {lista.map((r) => <Chip key={r.id} r={r} hoje={hoje} onAbrir={setAberta} />)}
                </div>
              );
            })}
            {daSemana.length === 0 && <p className="sm:hidden text-rise-fg-3 text-[13px]">Nenhuma release nesta semana.</p>}
          </div>
        )}
      </Painel>

      {/* Calendário do mês */}
      <Painel
        titulo={<span className="capitalize">{MESES[mes.mes - 1]} de {mes.ano}</span>}
        descricao="Cada release aparece no dia da entrega (real, se já entregue; senão, a prevista)"
        acoes={
          <>
            <Button size="sm" variant="secondary" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft size={15} /></Button>
            <Button size="sm" variant="secondary" onClick={() => setMes({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) })}>Hoje</Button>
            <Button size="sm" variant="secondary" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight size={15} /></Button>
          </>
        }
      >
        {carregando ? <Skeleton className="h-64" /> : (
          <>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {DIAS_SEMANA.map((d) => (
                <div key={d} className="text-center text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.06em] pb-1">{d}</div>
              ))}
              {grade.flat().map((d) => {
                const lista = mapa.get(d) ?? [];
                const foraDoMes = !d.startsWith(prefixoMes);
                const naSemana = semana.includes(d);
                return (
                  <div key={d}
                    className={`min-h-[56px] sm:min-h-[92px] rounded-[8px] border p-1 sm:p-1.5 flex flex-col gap-1 min-w-0 ${
                      d === hoje ? "border-brand" : naSemana ? "border-brand/40 bg-brand/5" : "border-rise-line"
                    } ${foraDoMes ? "opacity-40" : ""}`}>
                    <span className={`text-[11px] sm:text-[12px] font-data num ${d === hoje ? "text-brand font-semibold" : "text-rise-fg-3"}`}>{Number(d.slice(8))}</span>
                    {/* Celular: só pontinhos; telas maiores: nome da release */}
                    <div className="flex flex-wrap gap-1 sm:hidden">
                      {lista.map((r) => (
                        <button key={r.id} type="button" onClick={() => setAberta(r)} aria-label={r.nome}
                          className="size-2.5 rounded-full" style={{ backgroundColor: estaAtrasada(r, hoje) ? "var(--rise-neg)" : STATUS_RELEASE[r.status].cor }} />
                      ))}
                    </div>
                    <div className="hidden sm:flex flex-col gap-1 min-w-0">
                      {lista.slice(0, 3).map((r) => <Chip key={r.id} r={r} hoje={hoje} onAbrir={setAberta} compacto />)}
                      {lista.length > 3 && <span className="text-rise-fg-3 text-[11px]">+{lista.length - 3}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3 mt-3 text-[12px] text-rise-fg-3">
              {(Object.keys(STATUS_RELEASE) as StatusRelease[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ backgroundColor: STATUS_RELEASE[s].cor }} />{STATUS_RELEASE[s].rotulo}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-neg" />Atrasada</span>
            </div>

            {/* Lista do mês */}
            {doMes.length > 0 && (
              <ul className="mt-4 border-t border-rise-line pt-3 flex flex-col divide-y divide-rise-line">
                {doMes.map((r) => {
                  const atrasada = estaAtrasada(r, hoje);
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => setAberta(r)} className="w-full text-left py-2.5 flex items-start gap-3 hover:bg-rise-hover rounded-[8px] px-2 -mx-2">
                        <span className="font-data num text-rise-fg-2 text-[13px] w-12 flex-shrink-0 pt-0.5">{dataCurta(dataNoCalendario(r))}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-rise-fg text-[14px] font-medium truncate">{r.nome}</span>
                          {r.descricao && <span className="block text-rise-fg-3 text-[12px] truncate">{r.descricao}</span>}
                        </span>
                        <Badge variant={atrasada ? "error" : STATUS_RELEASE[r.status].tom} size="sm">
                          {atrasada ? "Atrasada" : STATUS_RELEASE[r.status].rotulo}
                        </Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Painel>

      {/* Detalhe */}
      {aberta && !form && (
        <Modal isOpen onClose={() => setAberta(null)} title={aberta.nome}
          description={estaAtrasada(aberta, hoje) ? "Atrasada" : STATUS_RELEASE[aberta.status].rotulo}
          footer={podeEditar ? (
            <div className="flex justify-between gap-2 w-full">
              <Button variant="ghost" onClick={() => excluir(aberta)}><Trash2 size={15} /> Excluir</Button>
              <Button onClick={() => setForm({ ...aberta, descricao: aberta.descricao ?? "" })}><Pencil size={15} /> Editar</Button>
            </div>
          ) : undefined}>
          <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2.5 text-[14px]">
            <dt className="text-rise-fg-3">Início</dt><dd className="text-rise-fg">{aberta.inicio ? dataLonga(aberta.inicio) : "—"}</dd>
            <dt className="text-rise-fg-3">Entrega prevista</dt><dd className="text-rise-fg">{dataLonga(aberta.entrega_prevista)}</dd>
            <dt className="text-rise-fg-3">Entrega real</dt><dd className="text-rise-fg">{aberta.entrega_real ? dataLonga(aberta.entrega_real) : "—"}</dd>
            {aberta.inicio && aberta.entrega_real && (
              <><dt className="text-rise-fg-3">Duração</dt><dd className="text-rise-fg">{textoDuracao(diasEntre(aberta.inicio, aberta.entrega_real))}</dd></>
            )}
          </dl>
          <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mt-5 mb-2">O que entrega</h3>
          <p className="text-rise-fg text-[14px] whitespace-pre-wrap break-words">{aberta.descricao || "Sem descrição."}</p>
        </Modal>
      )}

      {/* Criar / editar */}
      {form && (
        <Modal isOpen onClose={() => setForm(null)} title={form.id ? "Editar release" : "Nova release"}
          description="Visível para toda a empresa na página do departamento"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button>
              <Button loading={salvando} disabled={!formValido} onClick={salvar}>{form.id ? "Salvar" : "Criar release"}</Button>
            </div>
          }>
          <div className="flex flex-col gap-4">
            <Input label="Nome ou versão" required maxLength={120} placeholder="Ex.: v2.4 — Pix agendado"
              value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="Status" value={form.status}
                onChange={(e) => {
                  const s = e.target.value as StatusRelease;
                  setForm({ ...form, status: s, entrega_real: s === "entregue" ? form.entrega_real || hoje : null });
                }}
                options={(Object.keys(STATUS_RELEASE) as StatusRelease[]).map((s) => ({ value: s, label: STATUS_RELEASE[s].rotulo }))} />
              <Input label="Início" type="date" value={form.inicio ?? ""} onChange={(e) => setForm({ ...form, inicio: e.target.value || null })} />
              <Input label="Entrega prevista" type="date" required value={form.entrega_prevista}
                onChange={(e) => setForm({ ...form, entrega_prevista: e.target.value })} />
              {form.status === "entregue" && (
                <Input label="Entrega real" type="date" required value={form.entrega_real ?? ""}
                  onChange={(e) => setForm({ ...form, entrega_real: e.target.value || null })} />
              )}
            </div>
            <TextArea label="O que esta release entrega" rows={5} maxLength={4000}
              placeholder="Ex.: Agendamento de Pix, novo extrato, correções no onboarding…"
              value={form.descricao ?? ""} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
          </div>
        </Modal>
      )}
    </div>
  );
}
