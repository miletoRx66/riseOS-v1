import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Download, FolderKanban, Pencil, Plus, Rocket, Trash2, Upload } from "lucide-react";
import { ImportarReleases, baixarCsv } from "./ImportarReleases";
import { releasesParaCsv } from "../../../lib/importarReleases";
import { Painel, Kpis, Kpi } from "../common/Pagina";
import { Badge } from "../common/Badge";
import { Button } from "../common/Button";
import { Modal } from "../common/Modal";
import { Alert } from "../common/Alert";
import { Skeleton } from "../common/Loading";
import { Input, Select, TextArea } from "../common/FormFields";
import { filtroCls } from "../common/estilos";
import { useToast } from "../../context/ToastContext";
import { getOkrs, type OkrDB } from "../../../lib/services/okrs";
import {
  STATUS_RELEASE, ativa, dataNoCalendario, diasDaSemana, diasEntre, estaAtrasada, gradeDoMes, indicadoresPorProjeto,
  indicadoresReleases, isoLocal, porDia, rotuloRelease, textoDuracao, type StatusRelease,
} from "../../../lib/releases";
import {
  atualizarProjeto, atualizarRelease, criarProjeto, criarRelease, excluirRelease, listarProjetos, listarReleases,
  mensagemErroRelease, type ProjetoDB, type ReleaseDB, type ReleaseInput,
} from "../../../lib/services/releases";

const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const CORES = ["#D97706", "#0D9488", "#7C3AED", "#2563EB", "#16A34A", "#DB2777", "#64748B", "#4ACEAD"];

const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const dataLonga = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};
const semanasTxt = (dias: number) => textoDuracao(dias).replace(/^.*\(|\)$/g, "");

type FormRelease = ReleaseInput & { id?: string };
type Projetos = Map<string, ProjetoDB>;

function Chip({ r, projetos, hoje, onAbrir, compacto = false }: {
  r: ReleaseDB; projetos: Projetos; hoje: string; onAbrir: (r: ReleaseDB) => void; compacto?: boolean;
}) {
  const p = projetos.get(r.projeto_id);
  const atrasada = estaAtrasada(r, hoje);
  const rotulo = rotuloRelease(p?.nome, r.versao);
  return (
    <button
      type="button"
      onClick={() => onAbrir(r)}
      title={`${rotulo} · ${r.nome} · ${atrasada ? "Atrasada" : STATUS_RELEASE[r.status].rotulo}`}
      className={`w-full text-left flex items-center gap-1.5 rounded-[6px] border border-rise-line border-l-[3px] bg-rise-bg hover:border-brand transition-colors min-w-0 ${compacto ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1.5 text-[12px]"}`}
      style={{ borderLeftColor: p?.cor }}
    >
      <span className="size-2 rounded-full flex-shrink-0" style={{ backgroundColor: atrasada ? "var(--rise-neg)" : STATUS_RELEASE[r.status].cor }} aria-hidden />
      <span className="truncate text-rise-fg font-medium">{rotulo}</span>
      {!compacto && <span className="truncate text-rise-fg-3">{r.nome}</span>}
      {r.p0 && <span className="ml-auto flex-shrink-0 rounded-full bg-neg px-1 text-[9px] font-bold text-white">P0</span>}
    </button>
  );
}

export function ReleasesDepartamento({ departamentoId, podeEditar }: { departamentoId: string; podeEditar: boolean }) {
  const toast = useToast();
  const hoje = isoLocal(new Date());
  const [releases, setReleases] = useState<ReleaseDB[]>([]);
  const [projetos, setProjetos] = useState<ProjetoDB[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("todos");
  const [mes, setMes] = useState(() => ({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) }));
  const [aberta, setAberta] = useState<ReleaseDB | null>(null);
  const [form, setForm] = useState<FormRelease | null>(null);
  const [gerindoProjetos, setGerindoProjetos] = useState(false);
  const [importando, setImportando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = () =>
    Promise.all([listarReleases(departamentoId), listarProjetos(departamentoId)])
      .then(([r, p]) => { setReleases(r); setProjetos(p); setErro(null); })
      .catch((e) => setErro(mensagemErroRelease(e)))
      .finally(() => setCarregando(false));
  useEffect(() => { carregar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [departamentoId]);
  useEffect(() => { if (podeEditar) getOkrs().then(setOkrs).catch(() => {}); }, [podeEditar]);

  const mapaProjetos: Projetos = useMemo(() => new Map(projetos.map((p) => [p.id, p])), [projetos]);
  const ativos = projetos.filter((p) => p.ativo);
  const visiveis = filtro === "todos" ? releases : releases.filter((r) => r.projeto_id === filtro);
  const k = useMemo(() => indicadoresReleases(visiveis, hoje), [visiveis, hoje]);
  const porProjeto = useMemo(() => indicadoresPorProjeto(releases, projetos, hoje), [releases, projetos, hoje]);
  const mapa = useMemo(() => porDia(visiveis.filter(ativa)), [visiveis]);
  const semana = diasDaSemana(hoje);
  const grade = gradeDoMes(mes.ano, mes.mes);
  const prefixoMes = `${mes.ano}-${String(mes.mes).padStart(2, "0")}`;
  const doMes = visiveis
    .filter((r) => dataNoCalendario(r).startsWith(prefixoMes))
    .sort((a, b) => dataNoCalendario(a).localeCompare(dataNoCalendario(b)));
  const daSemana = visiveis.filter((r) => ativa(r) && semana.includes(dataNoCalendario(r)));
  const rotulo = (r: ReleaseDB) => rotuloRelease(mapaProjetos.get(r.projeto_id)?.nome, r.versao);

  const mudarMes = (delta: number) =>
    setMes(({ ano, mes: m }) => {
      const t = ano * 12 + (m - 1) + delta;
      return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
    });

  const novaRelease = () => setForm({
    projeto_id: filtro !== "todos" ? filtro : ativos[0]?.id ?? "",
    versao: "", nome: "", modulo: "", descricao: "", p0: false, okr_id: null,
    inicio: hoje, entrega_prevista: "", entrega_real: null, status: "planejada",
  });

  const salvar = async () => {
    if (!form) return;
    setSalvando(true);
    try {
      const dados: ReleaseInput = {
        projeto_id: form.projeto_id,
        versao: form.versao?.trim() || null,
        nome: form.nome.trim(),
        modulo: form.modulo?.trim() || null,
        descricao: form.descricao?.trim() || null,
        p0: form.p0,
        okr_id: form.okr_id || null,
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
    if (!window.confirm(`Excluir a release "${rotulo(r)} · ${r.nome}"? Isso não pode ser desfeito.`)) return;
    try {
      await excluirRelease(r.id);
      await carregar();
      setAberta(null);
      toast.success("Release excluída");
    } catch (e) {
      toast.error(mensagemErroRelease(e));
    }
  };

  const formValido = !!form && !!form.projeto_id && form.nome.trim().length >= 2 && !!form.entrega_prevista
    && (form.status !== "entregue" || !!form.entrega_real);

  return (
    <div className="flex flex-col gap-4 mb-8">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-semibold text-rise-fg text-[17px] leading-snug flex items-center gap-2">
          <Rocket size={20} /> Releases
        </h2>
        <div className="flex items-center gap-2 flex-wrap">
          <select aria-label="Projeto" value={filtro} onChange={(e) => setFiltro(e.target.value)} className={filtroCls}>
            <option value="todos">Todos os projetos</option>
            {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.ativo ? "" : " (arquivado)"}</option>)}
          </select>
          <Button size="sm" variant="secondary" disabled={!visiveis.length}
            onClick={() => baixarCsv(`releases-${hoje}.csv`, releasesParaCsv(
              [...visiveis].sort((a, b) => a.entrega_prevista.localeCompare(b.entrega_prevista)).map((r) => ({
                ...r, projeto: mapaProjetos.get(r.projeto_id)?.nome ?? "",
              })),
            ))}>
            <Download size={15} /> Exportar CSV
          </Button>
          {podeEditar && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setImportando(true)}>
                <Upload size={15} /> Importar releases
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setGerindoProjetos(true)}>
                <FolderKanban size={15} /> Projetos
              </Button>
              <Button size="sm" onClick={novaRelease} disabled={!ativos.length}>
                <Plus size={15} /> Nova release
              </Button>
            </>
          )}
        </div>
      </div>

      {erro && <Alert tone="error" title="Não foi possível carregar as releases.">{erro}</Alert>}

      <Kpis colunas={5}>
        <Kpi rotulo="Releases" valor={k.total}
          apoio={`${k.entreguesNoAno} entregues em ${hoje.slice(0, 4)}${k.canceladas ? ` · ${k.canceladas} cancelada${k.canceladas === 1 ? "" : "s"}` : ""}`}
          carregando={carregando} />
        <Kpi rotulo="Velocidade média" valor={k.velocidadeMediaDias === null ? "—" : `${k.velocidadeMediaDias} dias`}
          apoio={k.velocidadeMediaDias === null ? "Do início à entrega real" : `≈ ${semanasTxt(k.velocidadeMediaDias)} do início à entrega`}
          carregando={carregando} />
        <Kpi rotulo="Entregues no prazo" valor={k.pontualidade === null ? "—" : `${k.pontualidade}%`}
          apoio={`${k.entregues} entregue${k.entregues === 1 ? "" : "s"} no total`} carregando={carregando} />
        <Kpi rotulo="Em desenvolvimento" valor={k.emDesenvolvimento}
          apoio={k.atrasadas ? `${k.atrasadas} atrasada${k.atrasadas === 1 ? "" : "s"}` : "Nenhuma atrasada"}
          tom={k.atrasadas ? "neg" : undefined} carregando={carregando} />
        <Kpi rotulo="Próxima entrega" valor={k.proxima ? dataCurta(k.proxima.entrega_prevista) : "—"}
          apoio={k.proxima ? `${rotulo(k.proxima as ReleaseDB)} · ${k.proxima.nome}` : "Nada planejado"} carregando={carregando} />
      </Kpis>

      {/* Por projeto */}
      {filtro === "todos" && porProjeto.length > 0 && (
        <Painel flush titulo="Por projeto" descricao="Ritmo de entrega de cada projeto do Track">
          <div className="overflow-x-auto">
            <table className="tabela min-w-[720px]">
              <thead>
                <tr>
                  <th>Projeto</th><th>Releases</th><th>Entregues</th><th>Velocidade média</th><th>No prazo</th><th>Próxima entrega</th>
                </tr>
              </thead>
              <tbody>
                {porProjeto.map((x) => (
                  <tr key={x.projeto.id} className="cursor-pointer" onClick={() => setFiltro(x.projeto.id)}>
                    <td className="font-sans">
                      <span className="inline-flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: x.projeto.cor }} />
                        <span className="text-rise-fg font-medium">{x.projeto.nome}</span>
                      </span>
                    </td>
                    <td>{x.total}</td>
                    <td>{x.entregues}</td>
                    <td>{x.velocidadeMediaDias === null ? "—" : `${x.velocidadeMediaDias} dias`}</td>
                    <td>{x.pontualidade === null ? "—" : `${x.pontualidade}%`}</td>
                    <td className="font-sans text-rise-fg-2">
                      {x.proxima ? `${dataCurta(x.proxima.entrega_prevista)} · ${rotuloRelease(null, (x.proxima as ReleaseDB).versao) || x.proxima.nome}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
      )}

      {/* Semana atual */}
      <Painel titulo={<><CalendarDays size={16} /> Esta semana</>}
        descricao={`${dataCurta(semana[0])} a ${dataCurta(semana[6])}${daSemana.length ? ` · ${daSemana.length} release${daSemana.length === 1 ? "" : "s"}` : ""}`}>
        {carregando ? <Skeleton className="h-20" /> : (
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {semana.map((d, i) => {
              const lista = mapa.get(d) ?? [];
              const ehHoje = d === hoje;
              return (
                <div key={d} className={`rounded-[10px] border p-2 min-h-[72px] flex flex-col gap-1.5 min-w-0 ${ehHoje ? "border-brand bg-brand/5" : "border-rise-line"} ${lista.length === 0 ? "max-sm:hidden" : ""}`}>
                  <span className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${ehHoje ? "text-brand" : "text-rise-fg-3"}`}>
                    {DIAS_SEMANA[i]} {dataCurta(d)}
                  </span>
                  {lista.map((r) => <Chip key={r.id} r={r} projetos={mapaProjetos} hoje={hoje} onAbrir={setAberta} compacto />)}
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
                const naSemana = semana.includes(d);
                return (
                  <div key={d}
                    className={`min-h-[56px] sm:min-h-[96px] rounded-[8px] border p-1 sm:p-1.5 flex flex-col gap-1 min-w-0 ${
                      d === hoje ? "border-brand" : naSemana ? "border-brand/40 bg-brand/5" : "border-rise-line"
                    } ${d.startsWith(prefixoMes) ? "" : "opacity-40"}`}>
                    <span className={`text-[11px] sm:text-[12px] font-data num ${d === hoje ? "text-brand font-semibold" : "text-rise-fg-3"}`}>{Number(d.slice(8))}</span>
                    {/* Celular: pontinhos na cor do projeto; telas maiores: "Projeto versão" */}
                    <div className="flex flex-wrap gap-1 sm:hidden">
                      {lista.map((r) => (
                        <button key={r.id} type="button" onClick={() => setAberta(r)} aria-label={`${rotulo(r)} · ${r.nome}`}
                          className="size-2.5 rounded-full" style={{ backgroundColor: mapaProjetos.get(r.projeto_id)?.cor }} />
                      ))}
                    </div>
                    <div className="hidden sm:flex flex-col gap-1 min-w-0">
                      {lista.slice(0, 3).map((r) => <Chip key={r.id} r={r} projetos={mapaProjetos} hoje={hoje} onAbrir={setAberta} compacto />)}
                      {lista.length > 3 && <span className="text-rise-fg-3 text-[11px]">+{lista.length - 3}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-[12px] text-rise-fg-3">
              {projetos.filter((p) => p.ativo).map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 rounded-[2px]" style={{ backgroundColor: p.cor }} />{p.nome}
                </span>
              ))}
              <span className="inline-flex items-center gap-3 sm:ml-auto">
                {(Object.keys(STATUS_RELEASE) as StatusRelease[]).filter((s) => s !== "cancelada").map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ backgroundColor: STATUS_RELEASE[s].cor }} />{STATUS_RELEASE[s].rotulo}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-neg" />Atrasada</span>
              </span>
            </div>

            {doMes.length > 0 && (
              <ul className="mt-4 border-t border-rise-line pt-3 flex flex-col divide-y divide-rise-line">
                {doMes.map((r) => {
                  const atrasada = estaAtrasada(r, hoje);
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => setAberta(r)} className="w-full text-left py-2.5 flex items-start gap-3 hover:bg-rise-hover rounded-[8px] px-2 -mx-2">
                        <span className="font-data num text-rise-fg-2 text-[13px] w-12 flex-shrink-0 pt-0.5">{dataCurta(dataNoCalendario(r))}</span>
                        <span className="w-1 self-stretch rounded-full flex-shrink-0" style={{ backgroundColor: mapaProjetos.get(r.projeto_id)?.cor }} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-rise-fg text-[14px] truncate">
                            <span className="font-semibold">{rotulo(r)}</span> · {r.nome}
                            {r.modulo && <span className="text-rise-fg-3"> · {r.modulo}</span>}
                          </span>
                          {r.descricao && <span className="block text-rise-fg-3 text-[12px] truncate">{r.descricao}</span>}
                        </span>
                        <span className="flex items-center gap-1.5 flex-shrink-0">
                          {r.p0 && <Badge variant="error" size="sm">P0</Badge>}
                          <Badge variant={atrasada ? "error" : STATUS_RELEASE[r.status].tom} size="sm">
                            {atrasada ? "Atrasada" : STATUS_RELEASE[r.status].rotulo}
                          </Badge>
                        </span>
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
        <Modal isOpen onClose={() => setAberta(null)} title={`${rotulo(aberta)} · ${aberta.nome}`}
          description={estaAtrasada(aberta, hoje) ? "Atrasada" : STATUS_RELEASE[aberta.status].rotulo}
          footer={podeEditar ? (
            <div className="flex justify-between gap-2 w-full">
              <Button variant="ghost" onClick={() => excluir(aberta)}><Trash2 size={15} /> Excluir</Button>
              <Button onClick={() => setForm({ ...aberta, versao: aberta.versao ?? "", modulo: aberta.modulo ?? "", descricao: aberta.descricao ?? "" })}>
                <Pencil size={15} /> Editar
              </Button>
            </div>
          ) : undefined}>
          <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2.5 text-[14px]">
            <dt className="text-rise-fg-3">Projeto</dt>
            <dd className="text-rise-fg inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: mapaProjetos.get(aberta.projeto_id)?.cor }} />
              {mapaProjetos.get(aberta.projeto_id)?.nome ?? "—"}
              {aberta.p0 && <Badge variant="error" size="sm">P0 · bloqueador de fundação</Badge>}
            </dd>
            {aberta.modulo && <><dt className="text-rise-fg-3">Módulo / frente</dt><dd className="text-rise-fg">{aberta.modulo}</dd></>}
            {aberta.okr && <><dt className="text-rise-fg-3">OKR</dt><dd className="text-rise-fg">{aberta.okr.titulo}</dd></>}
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

      {/* Criar / editar release */}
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
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4">
              <Select label="Projeto" required value={form.projeto_id}
                onChange={(e) => setForm({ ...form, projeto_id: e.target.value })}
                options={[
                  ...(form.projeto_id ? [] : [{ value: "", label: "Escolha o projeto" }]),
                  ...projetos.filter((p) => p.ativo || p.id === form.projeto_id).map((p) => ({ value: p.id, label: p.nome })),
                ]} />
              <Input label="Número / versão" maxLength={20} placeholder="Ex.: 1.5" value={form.versao ?? ""}
                onChange={(e) => setForm({ ...form, versao: e.target.value })} />
            </div>
            <Input label="Nome" required maxLength={160} placeholder="Ex.: Distribuição parte 2 — lock-up, ANBIMA, histórico"
              value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Módulo / frente (opcional)" maxLength={60} placeholder="Ex.: Segurança, App, Plataforma"
                value={form.modulo ?? ""} onChange={(e) => setForm({ ...form, modulo: e.target.value })} />
              <Select label="OKR que ela puxa (opcional)" value={form.okr_id ?? ""}
                onChange={(e) => setForm({ ...form, okr_id: e.target.value || null })}
                options={[{ value: "", label: "Nenhum" }, ...okrs.map((o) => ({ value: o.id, label: o.titulo }))]} />
              <Select label="Andamento" value={form.status}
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
            <label className="flex items-start gap-3 rounded-[10px] border border-rise-line-3 p-3 cursor-pointer">
              <input type="checkbox" checked={form.p0} onChange={(e) => setForm({ ...form, p0: e.target.checked })}
                className="mt-0.5 size-4 accent-[var(--rise-neg)]" />
              <span>
                <span className="block font-medium text-rise-fg text-[14px]">P0 · bloqueador de fundação</span>
                <span className="block text-rise-fg-3 text-[12px] mt-0.5">Destrava outras entregas; aparece destacada no calendário.</span>
              </span>
            </label>
            <TextArea label="O que esta release entrega" rows={5} maxLength={4000}
              placeholder="Ex.: Lock-up, ANBIMA, histórico e triagem na distribuição de fundos…"
              value={form.descricao ?? ""} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
          </div>
        </Modal>
      )}

      {importando && (
        <ImportarReleases departamentoId={departamentoId} projetos={projetos} releases={releases}
          onImportou={carregar} onFechar={() => setImportando(false)} />
      )}

      {gerindoProjetos && (
        <GestaoProjetos departamentoId={departamentoId} projetos={projetos}
          onMudou={carregar} onFechar={() => setGerindoProjetos(false)} />
      )}
    </div>
  );
}

/** Lista de projetos do departamento: criar, renomear, trocar cor, arquivar. */
function GestaoProjetos({ departamentoId, projetos, onMudou, onFechar }: {
  departamentoId: string; projetos: ProjetoDB[]; onMudou: () => Promise<void> | void; onFechar: () => void;
}) {
  const toast = useToast();
  const [edicao, setEdicao] = useState<Record<string, { nome: string; descricao: string; cor: string }>>({});
  const [novo, setNovo] = useState({ nome: "", descricao: "", cor: CORES[0] });
  const [salvando, setSalvando] = useState<string | null>(null);

  const valor = (p: ProjetoDB) => edicao[p.id] ?? { nome: p.nome, descricao: p.descricao ?? "", cor: p.cor };
  const mudar = (p: ProjetoDB, m: Partial<{ nome: string; descricao: string; cor: string }>) =>
    setEdicao((e) => ({ ...e, [p.id]: { ...valor(p), ...m } }));

  const executar = async (chave: string, fn: () => Promise<void>, msg: string) => {
    setSalvando(chave);
    try { await fn(); await onMudou(); toast.success(msg); return true; }
    catch (e) { toast.error(mensagemErroRelease(e)); return false; }
    finally { setSalvando(null); }
  };

  return (
    <Modal isOpen onClose={onFechar} size="lg" title="Projetos"
      description="Espelho dos projetos do Track. Projeto arquivado some do calendário e do cadastro, mas mantém o histórico.">
      <ul className="flex flex-col gap-3">
        {projetos.map((p) => {
          const v = valor(p);
          const sujo = !!edicao[p.id];
          return (
            <li key={p.id} className={`rounded-[10px] border border-rise-line p-3 flex flex-col sm:flex-row gap-3 sm:items-center ${p.ativo ? "" : "opacity-60"}`}>
              <input type="color" aria-label={`Cor de ${p.nome}`} value={v.cor}
                onChange={(e) => mudar(p, { cor: e.target.value.toUpperCase() })}
                className="size-9 rounded-[8px] border border-rise-line-3 bg-transparent cursor-pointer flex-shrink-0" />
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                <Input aria-label="Nome" value={v.nome} maxLength={80} onChange={(e) => mudar(p, { nome: e.target.value })} />
                <Input aria-label="Descrição" value={v.descricao} maxLength={300} placeholder="Descrição"
                  onChange={(e) => mudar(p, { descricao: e.target.value })} />
              </div>
              <div className="flex gap-2 flex-shrink-0">
                {sujo && (
                  <Button size="sm" loading={salvando === p.id}
                    onClick={async () => {
                      if (await executar(p.id, () => atualizarProjeto(p.id, { nome: v.nome.trim(), descricao: v.descricao.trim() || null, cor: v.cor }), "Projeto atualizado")) {
                        setEdicao((e) => { const n = { ...e }; delete n[p.id]; return n; });
                      }
                    }}>Salvar</Button>
                )}
                <Button size="sm" variant="secondary" loading={salvando === `a${p.id}`}
                  onClick={() => executar(`a${p.id}`, () => atualizarProjeto(p.id, { ativo: !p.ativo }), p.ativo ? "Projeto arquivado" : "Projeto reativado")}>
                  {p.ativo ? "Arquivar" : "Reativar"}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 rounded-[10px] border border-dashed border-rise-line-3 p-3 flex flex-col sm:flex-row gap-3 sm:items-center">
        <input type="color" aria-label="Cor do novo projeto" value={novo.cor}
          onChange={(e) => setNovo({ ...novo, cor: e.target.value.toUpperCase() })}
          className="size-9 rounded-[8px] border border-rise-line-3 bg-transparent cursor-pointer flex-shrink-0" />
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
          <Input aria-label="Nome do novo projeto" placeholder="Novo projeto" maxLength={80} value={novo.nome}
            onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
          <Input aria-label="Descrição do novo projeto" placeholder="Descrição" maxLength={300} value={novo.descricao}
            onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} />
        </div>
        <Button size="sm" disabled={novo.nome.trim().length < 2} loading={salvando === "novo"}
          onClick={async () => {
            const ok = await executar("novo", () => criarProjeto(departamentoId,
              { nome: novo.nome.trim(), descricao: novo.descricao.trim() || null, cor: novo.cor, ativo: true },
              Math.max(0, ...projetos.map((p) => p.ordem)) + 1), "Projeto criado");
            if (ok) setNovo({ nome: "", descricao: "", cor: CORES[(projetos.length + 1) % CORES.length] });
          }}>
          <Plus size={14} /> Adicionar
        </Button>
      </div>
    </Modal>
  );
}
