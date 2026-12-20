import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Map as MapIcon, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Segmentado } from "../components/common/Pagina";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Modal } from "../components/common/Modal";
import { Skeleton } from "../components/common/Loading";
import { EmptyState } from "../components/common/EmptyState";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { filtroCls } from "../components/common/estilos";
import {
  COMPROMISSOS, colunaDaRelease, colunaDoItem, compromissoDaRelease, horizontes, opcoesTrimestre, trimestreDe,
  type Compromisso, type Situacao,
} from "../../lib/roadmap";
import { STATUS_RELEASE, dataNoCalendario, estaAtrasada, isoLocal, rotuloRelease } from "../../lib/releases";
import { listarProjetos, listarReleases, type ProjetoDB, type ReleaseDB } from "../../lib/services/releases";
import {
  atualizarItem, criarItem, excluirItem, listarItens, mensagemErroRoadmap, type ItemInput, type ItemRoadmap,
} from "../../lib/services/roadmap";
import { getOkrs, type OkrDB } from "../../lib/services/okrs";

type Mostrar = "tudo" | "releases" | "temas";
const curta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function Cartao({ compromisso, children, onClick, titulo }: {
  compromisso: Compromisso; children: React.ReactNode; onClick: () => void; titulo: string;
}) {
  const c = COMPROMISSOS[compromisso];
  return (
    <button type="button" onClick={onClick} title={titulo}
      className="w-full text-left rounded-[9px] border-[1.5px] px-2.5 py-1.5 text-[12.5px] leading-snug text-rise-fg hover:brightness-110 transition"
      style={{ borderColor: c.cor, borderStyle: c.tracejado ? "dashed" : "solid", background: `color-mix(in srgb, ${c.cor} 12%, transparent)` }}>
      {children}
    </button>
  );
}

const Tag = ({ children, cor }: { children: React.ReactNode; cor: string }) => (
  <span className="ml-1.5 inline-block align-middle rounded-full px-1.5 text-[9.5px] font-bold text-white" style={{ background: cor }}>{children}</span>
);

export default function Roadmap() {
  const { usuario, podeEditar: podeEditarDept } = useAuth();
  const toast = useToast();
  const hoje = isoLocal(new Date());
  const podeEditar = !!usuario?.isAdmin || podeEditarDept("produto");

  const [projetos, setProjetos] = useState<ProjetoDB[]>([]);
  const [releases, setReleases] = useState<ReleaseDB[]>([]);
  const [itens, setItens] = useState<ItemRoadmap[]>([]);
  const [okrs, setOkrs] = useState<OkrDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState<Mostrar>("tudo");
  const [projetoFiltro, setProjetoFiltro] = useState("");
  const [release, setRelease] = useState<ReleaseDB | null>(null);
  const [item, setItem] = useState<(ItemInput & { id?: string }) | null>(null);
  const [vendoItem, setVendoItem] = useState<ItemRoadmap | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = () =>
    Promise.all([listarProjetos("produto"), listarReleases("produto"), listarItens()])
      .then(([p, r, i]) => { setProjetos(p); setReleases(r); setItens(i); setErro(null); })
      .catch((e) => setErro(mensagemErroRoadmap(e)))
      .finally(() => setCarregando(false));
  useEffect(() => { carregar(); getOkrs().then(setOkrs).catch(() => {}); }, []);

  const cols = horizontes(hoje);
  const okrPorId = useMemo(() => new Map(okrs.map((o) => [o.id, o])), [okrs]);
  const linhas = projetos.filter((p) => p.ativo && (!projetoFiltro || p.id === projetoFiltro));

  const celula = useMemo(() => {
    const m = new Map<string, { releases: ReleaseDB[]; itens: ItemRoadmap[] }>();
    const k = (p: string, c: string) => `${p}|${c}`;
    const pega = (p: string, c: string) => m.get(k(p, c)) ?? (m.set(k(p, c), { releases: [], itens: [] }), m.get(k(p, c))!);
    if (mostrar !== "temas") {
      for (const r of releases) {
        const c = colunaDaRelease(r, hoje);
        if (c) pega(r.projeto_id, c).releases.push(r);
      }
    }
    if (mostrar !== "releases") {
      for (const i of itens) {
        const c = colunaDoItem(i, hoje);
        if (c) pega(i.projeto_id, c).itens.push(i);
      }
    }
    for (const v of m.values()) v.releases.sort((a, b) => dataNoCalendario(a).localeCompare(dataNoCalendario(b)));
    return m;
  }, [releases, itens, mostrar, hoje]);

  const okrsUsados = useMemo(() => {
    const ids = new Set<string>();
    for (const v of celula.values()) {
      v.releases.forEach((r) => r.okr_id && ids.add(r.okr_id));
      v.itens.forEach((i) => i.okr_id && ids.add(i.okr_id));
    }
    return [...ids].map((id) => okrPorId.get(id)).filter(Boolean) as OkrDB[];
  }, [celula, okrPorId]);

  const novo = (projeto_id: string, coluna: string) => setItem({
    projeto_id, titulo: "", descricao: null, modulo: null,
    trimestre: coluna === "horizonte" ? null : coluna, compromisso: "planejado", situacao: "aberto", p0: false, okr_id: null,
  });

  const salvar = async () => {
    if (!item) return;
    setSalvando(true);
    try {
      const { id, ...dados } = item;
      const limpo = { ...dados, titulo: dados.titulo.trim(), descricao: dados.descricao?.trim() || null, modulo: dados.modulo?.trim() || null };
      if (id) await atualizarItem(id, limpo); else await criarItem(limpo);
      await carregar();
      toast.success(id ? "Item atualizado" : "Item criado");
      setItem(null);
    } catch (e) { toast.error(mensagemErroRoadmap(e)); }
    finally { setSalvando(false); }
  };

  const excluir = async (i: ItemRoadmap) => {
    if (!window.confirm(`Excluir "${i.titulo}" do roadmap?`)) return;
    try { await excluirItem(i.id); await carregar(); setVendoItem(null); toast.success("Item excluído"); }
    catch (e) { toast.error(mensagemErroRoadmap(e)); }
  };

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Roadmap"
        descricao="Projetos do Track × horizonte. As releases entram sozinhas pela data de entrega; temas, apostas e marcos são cadastrados pela equipe do Produto."
        acoes={podeEditar && projetos.some((p) => p.ativo) ? (
          <Button onClick={() => novo(linhas[0]?.id ?? projetos.find((p) => p.ativo)!.id, cols[1].chave)}><Plus size={16} /> Novo item</Button>
        ) : undefined}
      />

      {erro && <Alert tone="error" title="Não foi possível carregar o roadmap.">{erro}</Alert>}

      {okrsUsados.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {okrsUsados.map((o) => (
            <Link key={o.id} to="/okrs" className="rounded-full border border-rise-line-3 px-3 py-1 text-[12px] font-semibold text-rise-fg hover:border-brand">{o.titulo}</Link>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <select aria-label="Projeto" value={projetoFiltro} onChange={(e) => setProjetoFiltro(e.target.value)} className={filtroCls}>
          <option value="">Todos os projetos</option>
          {projetos.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <Segmentado<Mostrar> rotulo="Mostrar" valor={mostrar} onChange={setMostrar}
          opcoes={[{ valor: "tudo", label: "Tudo" }, { valor: "releases", label: "Releases" }, { valor: "temas", label: "Temas e apostas" }]} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-rise-fg-2 sm:ml-auto">
          {(Object.keys(COMPROMISSOS) as Compromisso[]).map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] border-[1.5px]" style={{ borderColor: COMPROMISSOS[c].cor, borderStyle: COMPROMISSOS[c].tracejado ? "dashed" : "solid" }} />
              {COMPROMISSOS[c].rotulo}
            </span>
          ))}
          <span className="inline-flex items-center gap-1"><Tag cor="var(--rise-pos)">OK</Tag> entregue</span>
          <span className="inline-flex items-center gap-1"><Tag cor="var(--rise-neg)">P0</Tag> bloqueador de fundação</span>
        </div>
      </div>

      {carregando ? (
        <Skeleton className="h-96" />
      ) : linhas.length === 0 ? (
        <EmptyState icon={<MapIcon size={20} />} title="Nenhum projeto ativo" description="Os projetos são cadastrados na página do Produto (botão Projetos)." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-rise-line-2 bg-rise-surface">
          <table className="w-full min-w-[1100px] border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-[2] bg-rise-raised text-left px-3 py-2.5 text-[12px] font-semibold text-rise-fg-2 border-b border-rise-line w-[190px]">Projeto</th>
                {cols.map((c) => (
                  <th key={c.chave} className={`text-left px-3 py-2.5 border-b border-l border-rise-line ${c.agora ? "bg-warn/10" : "bg-rise-raised"}`}>
                    <span className="block text-rise-fg text-[13px] font-semibold">{c.rotulo}</span>
                    <span className="block text-rise-fg-3 text-[11px] uppercase tracking-[0.04em]">{c.sub}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((p) => (
                <tr key={p.id}>
                  <th className="sticky left-0 z-[1] bg-rise-surface text-left align-top px-3 py-3 border-b border-rise-line border-l-4" style={{ borderLeftColor: p.cor }}>
                    <span className="block text-rise-fg text-[13.5px] font-semibold leading-tight">{p.nome}</span>
                    {p.descricao && <span className="block text-rise-fg-3 text-[11px] mt-0.5 font-normal">{p.descricao}</span>}
                  </th>
                  {cols.map((c) => {
                    const v = celula.get(`${p.id}|${c.chave}`) ?? { releases: [], itens: [] };
                    return (
                      <td key={c.chave} className={`align-top px-2.5 py-2.5 border-b border-l border-rise-line min-w-[240px] ${c.agora ? "bg-warn/5" : ""}`}>
                        <div className="flex flex-col gap-1.5">
                          {v.releases.map((r) => {
                            const entregue = r.status === "entregue";
                            const atrasada = estaAtrasada(r, hoje);
                            return (
                              <Cartao key={r.id} compromisso={compromissoDaRelease(r.status)} onClick={() => setRelease(r)} titulo={r.descricao ?? r.nome}>
                                {r.versao && <span className="font-bold font-data num mr-1">{r.versao}</span>}
                                {r.nome}
                                {r.modulo && <span className="text-rise-fg-3 font-semibold"> · {r.modulo}</span>}
                                {!entregue && <span className={atrasada ? "text-neg font-semibold" : "text-rise-fg-3"}> · {curta(r.entrega_prevista)}</span>}
                                {entregue && <Tag cor="var(--rise-pos)">OK</Tag>}
                                {r.p0 && <Tag cor="var(--rise-neg)">P0</Tag>}
                              </Cartao>
                            );
                          })}
                          {v.itens.map((i) => (
                            <Cartao key={i.id} compromisso={i.compromisso} onClick={() => setVendoItem(i)} titulo={i.descricao ?? i.titulo}>
                              <span className={i.situacao === "concluido" ? "line-through decoration-rise-fg-4" : ""}>{i.titulo}</span>
                              {i.modulo && <span className="text-rise-fg-3 font-semibold"> · {i.modulo}</span>}
                              {i.situacao === "concluido" && <Tag cor="var(--rise-pos)">OK</Tag>}
                              {i.p0 && <Tag cor="var(--rise-neg)">P0</Tag>}
                            </Cartao>
                          ))}
                          {podeEditar && (
                            <button type="button" onClick={() => novo(p.id, c.chave)}
                              className="self-start inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[11.5px] text-rise-fg-3 hover:text-rise-fg hover:bg-rise-hover">
                              <Plus size={12} /> item
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Release (somente leitura; edição na página do Produto) */}
      {release && (
        <Modal isOpen onClose={() => setRelease(null)} title={`${rotuloRelease(projetos.find((p) => p.id === release.projeto_id)?.nome, release.versao)} · ${release.nome}`}
          description={`${STATUS_RELEASE[release.status].rotulo} · entrega ${curta(dataNoCalendario(release))}/${dataNoCalendario(release).slice(0, 4)} · ${trimestreDe(dataNoCalendario(release)).replace("-", " ")}`}
          footer={
            <Link to="/departamentos/produto" className="inline-flex items-center gap-1.5 text-brand text-[13px] font-semibold hover:underline">
              <ExternalLink size={14} /> Ver nas releases do Produto
            </Link>
          }>
          {release.p0 && <Badge variant="error" className="mb-3">P0 · bloqueador de fundação</Badge>}
          {release.okr_id && okrPorId.get(release.okr_id) && <p className="text-rise-fg-2 text-[13px] mb-3">OKR: {okrPorId.get(release.okr_id)!.titulo}</p>}
          <p className="text-rise-fg text-[14px] whitespace-pre-wrap break-words">{release.descricao || "Sem descrição."}</p>
        </Modal>
      )}

      {/* Item: visualização */}
      {vendoItem && !item && (
        <Modal isOpen onClose={() => setVendoItem(null)} title={vendoItem.titulo}
          description={`${projetos.find((p) => p.id === vendoItem.projeto_id)?.nome ?? ""} · ${vendoItem.trimestre ? vendoItem.trimestre.replace("-", " ") : "Horizonte"} · ${COMPROMISSOS[vendoItem.compromisso].rotulo}`}
          footer={podeEditar ? (
            <div className="flex justify-between gap-2 w-full">
              <Button variant="ghost" onClick={() => excluir(vendoItem)}><Trash2 size={15} /> Excluir</Button>
              <Button onClick={() => { const { criado_em: _c, ordem: _o, ...rest } = vendoItem; setItem(rest); setVendoItem(null); }}>Editar</Button>
            </div>
          ) : undefined}>
          <div className="flex flex-wrap gap-2 mb-3">
            {vendoItem.situacao !== "aberto" && <Badge variant={vendoItem.situacao === "concluido" ? "success" : "default"}>{vendoItem.situacao === "concluido" ? "Concluído" : "Descartado"}</Badge>}
            {vendoItem.p0 && <Badge variant="error">P0 · bloqueador de fundação</Badge>}
            {vendoItem.modulo && <Badge>{vendoItem.modulo}</Badge>}
          </div>
          {vendoItem.okr_id && okrPorId.get(vendoItem.okr_id) && <p className="text-rise-fg-2 text-[13px] mb-3">OKR: {okrPorId.get(vendoItem.okr_id)!.titulo}</p>}
          <p className="text-rise-fg text-[14px] whitespace-pre-wrap break-words">{vendoItem.descricao || "Sem descrição."}</p>
        </Modal>
      )}

      {/* Item: criar / editar */}
      {item && (
        <Modal isOpen onClose={() => setItem(null)} title={item.id ? "Editar item do roadmap" : "Novo item do roadmap"}
          description="Temas, apostas e marcos. Releases com data entram sozinhas pela página do Produto."
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="secondary" onClick={() => setItem(null)}>Cancelar</Button>
              <Button loading={salvando} disabled={item.titulo.trim().length < 2 || !item.projeto_id} onClick={salvar}>{item.id ? "Salvar" : "Criar item"}</Button>
            </div>
          }>
          <div className="flex flex-col gap-4">
            <Input label="Título" required maxLength={160} placeholder="Ex.: Onboarding de fundos por IA" value={item.titulo}
              onChange={(e) => setItem({ ...item, titulo: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="Projeto" value={item.projeto_id} onChange={(e) => setItem({ ...item, projeto_id: e.target.value })}
                options={projetos.filter((p) => p.ativo || p.id === item.projeto_id).map((p) => ({ value: p.id, label: p.nome }))} />
              <Select label="Horizonte" value={item.trimestre ?? ""} onChange={(e) => setItem({ ...item, trimestre: e.target.value || null })}
                options={opcoesTrimestre(hoje, item.trimestre).map((o) => ({ value: o.valor, label: o.rotulo }))} />
              <Select label="Compromisso" value={item.compromisso} onChange={(e) => setItem({ ...item, compromisso: e.target.value as Compromisso })}
                options={(Object.keys(COMPROMISSOS) as Compromisso[]).map((c) => ({ value: c, label: COMPROMISSOS[c].rotulo }))} />
              <Select label="Situação" value={item.situacao} onChange={(e) => setItem({ ...item, situacao: e.target.value as Situacao })}
                options={[{ value: "aberto", label: "Aberto" }, { value: "concluido", label: "Concluído" }, { value: "descartado", label: "Descartado" }]} />
              <Input label="Módulo / frente (opcional)" maxLength={60} placeholder="Ex.: Plataforma, App" value={item.modulo ?? ""}
                onChange={(e) => setItem({ ...item, modulo: e.target.value })} />
              <Select label="OKR que ele puxa (opcional)" value={item.okr_id ?? ""} onChange={(e) => setItem({ ...item, okr_id: e.target.value || null })}
                options={[{ value: "", label: "Nenhum" }, ...okrs.map((o) => ({ value: o.id, label: o.titulo }))]} />
            </div>
            <label className="flex items-start gap-3 rounded-[10px] border border-rise-line-3 p-3 cursor-pointer">
              <input type="checkbox" checked={item.p0} onChange={(e) => setItem({ ...item, p0: e.target.checked })} className="mt-0.5 size-4 accent-[var(--rise-neg)]" />
              <span>
                <span className="block font-medium text-rise-fg text-[14px]">P0 · bloqueador de fundação</span>
                <span className="block text-rise-fg-3 text-[12px] mt-0.5">Destrava outras entregas.</span>
              </span>
            </label>
            <TextArea label="Descrição" rows={4} maxLength={4000} value={item.descricao ?? ""} onChange={(e) => setItem({ ...item, descricao: e.target.value })} />
          </div>
        </Modal>
      )}
    </Pagina>
  );
}
