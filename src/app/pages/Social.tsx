import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  CalendarDays, ChevronLeft, ChevronRight, Download, Kanban, List, Megaphone, Plus, Search, SlidersHorizontal,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Painel, Kpis, Kpi, Segmentado } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Button } from "../components/common/Button";
import { Alert } from "../components/common/Alert";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls } from "../components/common/estilos";
import { ConteudoModal, VAZIO, dataBR } from "../components/social/ConteudoModal";
import { OpcoesModal } from "../components/social/OpcoesModal";
import { baixarCsv } from "../components/departamentos/ImportarReleases";
import { STATUS_SOCIAL, estaAtrasado, indicadoresSocial, socialParaCsv, statusInfo, type StatusSocial } from "../../lib/social";
import { diasDaSemana, gradeDoMes, isoLocal } from "../../lib/releases";
import {
  atualizarConteudo, listarConteudos, listarEquipeSocial, listarOpcoes, mensagemErroSocial,
  type ConteudoDB, type ConteudoInput, type OpcaoSocial,
} from "../../lib/services/social";

type Visao = "calendario" | "quadro" | "lista";
const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default function Social() {
  const { usuario, podeEditar: podeEditarDept } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const hoje = isoLocal(new Date());
  const podeEditar = !!usuario?.isAdmin || podeEditarDept("mkt");

  const [conteudos, setConteudos] = useState<ConteudoDB[]>([]);
  const [opcoes, setOpcoes] = useState<OpcaoSocial[]>([]);
  const [equipe, setEquipe] = useState<{ id: string; nome: string }[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [visao, setVisao] = useState<Visao>(() => {
    try { return (localStorage.getItem("riseos.social.visao") as Visao) || "calendario"; } catch { return "calendario"; }
  });
  const [mes, setMes] = useState(() => ({ ano: +hoje.slice(0, 4), mes: +hoje.slice(5, 7) }));
  const [busca, setBusca] = useState("");
  const [canal, setCanal] = useState("");
  const [objetivo, setObjetivo] = useState("");
  const [quem, setQuem] = useState("");
  const [novo, setNovo] = useState<ConteudoInput | null>(null);
  const [opcoesAbertas, setOpcoesAbertas] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);

  const carregar = () =>
    Promise.all([listarConteudos(), listarOpcoes()])
      .then(([c, o]) => { setConteudos(c); setOpcoes(o); setErro(null); })
      .catch((e) => setErro(mensagemErroSocial(e)))
      .finally(() => setCarregando(false));
  useEffect(() => { carregar(); listarEquipeSocial().then(setEquipe).catch(() => {}); }, []);

  const mudarVisao = (v: Visao) => { setVisao(v); try { localStorage.setItem("riseos.social.visao", v); } catch { /* ignore */ } };

  const porId = useMemo(() => new Map(opcoes.map((o) => [o.id, o])), [opcoes]);
  const filtrados = conteudos.filter((c) =>
    (!busca || c.titulo.toLowerCase().includes(busca.toLowerCase()) || (c.legenda ?? "").toLowerCase().includes(busca.toLowerCase()))
    && (!canal || c.canais.includes(canal))
    && (!objetivo || c.objetivo_id === objetivo)
    && (!quem || c.responsavel_id === quem));

  const prefixoMes = `${mes.ano}-${String(mes.mes).padStart(2, "0")}`;
  const k = indicadoresSocial(filtrados, hoje, prefixoMes);
  const doMes = filtrados.filter((c) => c.data.startsWith(prefixoMes));
  const porDia = useMemo(() => {
    const m = new Map<string, ConteudoDB[]>();
    for (const c of filtrados) m.set(c.data, [...(m.get(c.data) ?? []), c]);
    return m;
  }, [filtrados]);
  const semana = diasDaSemana(hoje);

  const abertoId = params.get("conteudo");
  const aberto = abertoId ? conteudos.find((c) => c.id === abertoId) ?? null : null;
  const abrir = (id: string | null) => {
    const p = new URLSearchParams(params);
    if (id) p.set("conteudo", id); else p.delete("conteudo");
    setParams(p, { replace: true });
  };

  const mudarMes = (d: number) => setMes(({ ano, mes: m }) => {
    const t = ano * 12 + (m - 1) + d;
    return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
  });

  const mover = async (id: string, patch: Partial<ConteudoInput>, msg: string) => {
    const antes = conteudos;
    setConteudos((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    try { await atualizarConteudo(id, patch); toast.success(msg); }
    catch (e) { setConteudos(antes); toast.error(mensagemErroSocial(e)); }
  };

  const exportar = () => baixarCsv(`social-${hoje}.csv`, socialParaCsv(filtrados.map((c) => ({
    data: c.data, hora: c.hora, titulo: c.titulo, status: c.status,
    canais: c.canais.map((id) => porId.get(id)?.rotulo ?? "").filter(Boolean),
    formato: c.formato_id ? porId.get(c.formato_id)?.rotulo ?? null : null,
    objetivo: c.objetivo_id ? porId.get(c.objetivo_id)?.rotulo ?? null : null,
    responsavel: c.responsavel?.nome ?? null, legenda: c.legenda, link_publicacao: c.link_publicacao,
  }))));

  const Pontos = ({ c }: { c: ConteudoDB }) => (
    <span className="inline-flex gap-0.5 flex-shrink-0">
      {c.canais.slice(0, 4).map((id) => <span key={id} className="size-1.5 rounded-full" style={{ backgroundColor: porId.get(id)?.cor }} />)}
    </span>
  );

  const Chip = ({ c }: { c: ConteudoDB }) => {
    const atrasado = estaAtrasado(c, hoje);
    return (
      <button type="button" onClick={() => abrir(c.id)} draggable={podeEditar}
        onDragStart={() => setArrastando(c.id)} onDragEnd={() => setArrastando(null)}
        title={`${c.titulo} · ${statusInfo(c.status).rotulo}`}
        className="w-full text-left flex items-center gap-1.5 rounded-[6px] border border-rise-line border-l-[3px] bg-rise-bg hover:border-brand px-1.5 py-0.5 text-[11px] min-w-0"
        style={{ borderLeftColor: atrasado ? "var(--rise-neg)" : statusInfo(c.status).cor }}>
        {c.hora && <span className="text-rise-fg-3 font-data num flex-shrink-0">{c.hora.slice(0, 5)}</span>}
        <span className="truncate text-rise-fg font-medium">{c.titulo}</span>
        <Pontos c={c} />
      </button>
    );
  };

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Social"
        descricao="Calendário de conteúdo das redes da Rise"
        acoes={
          <>
            <Button variant="secondary" onClick={exportar} disabled={!filtrados.length}><Download size={16} /> Exportar CSV</Button>
            {podeEditar && <Button variant="secondary" onClick={() => setOpcoesAbertas(true)}><SlidersHorizontal size={16} /> Opções</Button>}
            {podeEditar && <Button onClick={() => setNovo(VAZIO(hoje))}><Plus size={16} /> Novo conteúdo</Button>}
          </>
        }
      />

      {!podeEditar && (
        <Alert tone="info" title="Modo leitura">Você vê o calendário do Social; só a equipe de Marketing cria e altera conteúdos.</Alert>
      )}
      {erro && <Alert tone="error" title="Não foi possível carregar o Social.">{erro}</Alert>}

      <Kpis colunas={5}>
        <Kpi rotulo={`Em ${MESES[mes.mes - 1]}`} valor={k.noMes} apoio={`${k.publicadosNoMes} publicado${k.publicadosNoMes === 1 ? "" : "s"}`} carregando={carregando} />
        <Kpi rotulo="Próximos 7 dias" valor={k.proximos7} apoio="A publicar" carregando={carregando} />
        <Kpi rotulo="Agendados" valor={k.agendados} apoio="Prontos para sair" carregando={carregando} />
        <Kpi rotulo="Em produção" valor={k.emProducao} apoio="Roteiro e design" carregando={carregando} />
        <Kpi rotulo="Atrasados" valor={k.atrasados} apoio="Data passou sem publicar" tom={k.atrasados ? "neg" : undefined} carregando={carregando} />
      </Kpis>

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand w-full sm:w-60">
          <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
          <input type="search" aria-label="Buscar conteúdo" value={busca} onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar título ou legenda" className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]" />
        </label>
        <select aria-label="Canal" value={canal} onChange={(e) => setCanal(e.target.value)} className={filtroCls}>
          <option value="">Todos os canais</option>
          {opcoes.filter((o) => o.tipo === "canal").map((o) => <option key={o.id} value={o.id}>{o.rotulo}</option>)}
        </select>
        <select aria-label="Objetivo" value={objetivo} onChange={(e) => setObjetivo(e.target.value)} className={filtroCls}>
          <option value="">Todos os objetivos</option>
          {opcoes.filter((o) => o.tipo === "objetivo").map((o) => <option key={o.id} value={o.id}>{o.rotulo}</option>)}
        </select>
        <select aria-label="Responsável" value={quem} onChange={(e) => setQuem(e.target.value)} className={filtroCls}>
          <option value="">Todos os responsáveis</option>
          {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <Segmentado<Visao> className="sm:ml-auto" rotulo="Visualização" valor={visao} onChange={mudarVisao}
          opcoes={[
            { valor: "calendario", label: "Calendário", icone: <CalendarDays size={14} /> },
            { valor: "quadro", label: "Quadro", icone: <Kanban size={14} /> },
            { valor: "lista", label: "Lista", icone: <List size={14} /> },
          ]} />
      </div>

      {carregando ? (
        <Skeleton className="h-96" />
      ) : conteudos.length === 0 ? (
        <EmptyState icon={<Megaphone size={20} />} title="Nenhum conteúdo ainda"
          description={podeEditar ? "Crie o primeiro conteúdo do calendário." : "O Marketing ainda não cadastrou conteúdos."}
          action={podeEditar ? { label: "Novo conteúdo", onClick: () => setNovo(VAZIO(hoje)) } : undefined} />
      ) : visao === "calendario" ? (
        <Painel
          titulo={<span className="capitalize">{MESES[mes.mes - 1]} de {mes.ano}</span>}
          descricao={podeEditar ? "Clique num dia vazio para criar; arraste um conteúdo para mudar a data" : "Clique num conteúdo para ver os detalhes"}
          acoes={
            <>
              <Button size="sm" variant="secondary" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft size={15} /></Button>
              <Button size="sm" variant="secondary" onClick={() => setMes({ ano: +hoje.slice(0, 4), mes: +hoje.slice(5, 7) })}>Hoje</Button>
              <Button size="sm" variant="secondary" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight size={15} /></Button>
            </>
          }>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {DIAS.map((d) => <div key={d} className="text-center text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.06em] pb-1">{d}</div>)}
            {gradeDoMes(mes.ano, mes.mes).flat().map((d) => {
              const lista = porDia.get(d) ?? [];
              return (
                <div key={d}
                  onDragOver={(e) => { if (podeEditar && arrastando) e.preventDefault(); }}
                  onDrop={() => { if (arrastando) { const c = conteudos.find((x) => x.id === arrastando); if (c && c.data !== d) mover(c.id, { data: d }, `Movido para ${dataBR(d)}`); } setArrastando(null); }}
                  onClick={(e) => { if (podeEditar && e.target === e.currentTarget) setNovo(VAZIO(d)); }}
                  className={`min-h-[60px] sm:min-h-[110px] rounded-[8px] border p-1 sm:p-1.5 flex flex-col gap-1 min-w-0 ${podeEditar ? "cursor-pointer" : ""} ${
                    d === hoje ? "border-brand" : semana.includes(d) ? "border-brand/40 bg-brand/5" : "border-rise-line"} ${d.startsWith(prefixoMes) ? "" : "opacity-40"}`}>
                  <span className={`text-[11px] sm:text-[12px] font-data num pointer-events-none ${d === hoje ? "text-brand font-semibold" : "text-rise-fg-3"}`}>{+d.slice(8)}</span>
                  <div className="flex flex-wrap gap-1 sm:hidden">
                    {lista.map((c) => (
                      <button key={c.id} type="button" aria-label={c.titulo} onClick={() => abrir(c.id)} className="size-2.5 rounded-full"
                        style={{ backgroundColor: estaAtrasado(c, hoje) ? "var(--rise-neg)" : statusInfo(c.status).cor }} />
                    ))}
                  </div>
                  <div className="hidden sm:flex flex-col gap-1 min-w-0">
                    {lista.slice(0, 4).map((c) => <Chip key={c.id} c={c} />)}
                    {lista.length > 4 && <span className="text-rise-fg-3 text-[11px]">+{lista.length - 4}</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-[12px] text-rise-fg-3">
            {STATUS_SOCIAL.map((s) => (
              <span key={s.valor} className="inline-flex items-center gap-1.5"><span className="w-3 h-2 rounded-[2px]" style={{ backgroundColor: s.cor }} />{s.rotulo}</span>
            ))}
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-2 rounded-[2px] bg-neg" />Atrasado</span>
            <span className="sm:ml-auto inline-flex items-center gap-1.5">Pontos = canais</span>
          </div>
        </Painel>
      ) : visao === "quadro" ? (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {STATUS_SOCIAL.map((s) => {
            const col = filtrados.filter((c) => c.status === s.valor && (s.valor !== "publicado" || c.data.startsWith(prefixoMes)));
            return (
              <div key={s.valor}
                onDragOver={(e) => { if (podeEditar && arrastando) e.preventDefault(); }}
                onDrop={() => { if (arrastando) { const c = conteudos.find((x) => x.id === arrastando); if (c && c.status !== s.valor) mover(c.id, { status: s.valor as StatusSocial }, `Andamento: ${s.rotulo}`); } setArrastando(null); }}
                className="w-[260px] flex-shrink-0 rounded-[12px] bg-rise-surface border border-rise-line-2 p-2.5 flex flex-col gap-2">
                <div className="flex items-center gap-2 px-1">
                  <span className="size-2 rounded-full" style={{ backgroundColor: s.cor }} />
                  <span className="text-rise-fg text-[13px] font-semibold">{s.rotulo}</span>
                  <span className="text-rise-fg-3 text-[12px] ml-auto">{col.length}</span>
                </div>
                {s.valor === "publicado" && <span className="px-1 text-rise-fg-3 text-[11px]">Só os de {MESES[mes.mes - 1]}</span>}
                {col.map((c) => {
                  const atrasado = estaAtrasado(c, hoje);
                  return (
                    <button key={c.id} type="button" draggable={podeEditar} onDragStart={() => setArrastando(c.id)} onDragEnd={() => setArrastando(null)}
                      onClick={() => abrir(c.id)}
                      className="text-left rounded-[10px] bg-rise-bg border border-rise-line p-2.5 hover:border-brand flex flex-col gap-1.5">
                      <span className="text-rise-fg text-[13px] font-medium line-clamp-2">{c.titulo}</span>
                      <span className={`text-[12px] ${atrasado ? "text-neg font-semibold" : "text-rise-fg-3"}`}>
                        {dataBR(c.data)}{c.hora ? ` · ${c.hora.slice(0, 5)}` : ""}{atrasado ? " · atrasado" : ""}
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {c.canais.map((id) => porId.get(id)).filter(Boolean).map((o) => (
                          <span key={o!.id} className="inline-flex items-center gap-1 text-[11px] text-rise-fg-2">
                            <span className="size-1.5 rounded-full" style={{ backgroundColor: o!.cor }} />{o!.rotulo}
                          </span>
                        ))}
                      </span>
                      {c.responsavel && <span className="text-rise-fg-3 text-[11px]">{c.responsavel.nome}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <Painel flush titulo={<span className="capitalize">{MESES[mes.mes - 1]} de {mes.ano}</span>}
          acoes={
            <>
              <Button size="sm" variant="secondary" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft size={15} /></Button>
              <Button size="sm" variant="secondary" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight size={15} /></Button>
            </>
          }>
          {doMes.length === 0 ? (
            <p className="px-6 pb-6 text-rise-fg-3 text-[13px]">Nenhum conteúdo neste mês.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabela min-w-[820px]">
                <thead><tr><th>Data</th><th>Conteúdo</th><th>Canais</th><th>Formato</th><th>Objetivo</th><th>Andamento</th><th>Responsável</th></tr></thead>
                <tbody>
                  {doMes.map((c) => {
                    const atrasado = estaAtrasado(c, hoje);
                    return (
                      <tr key={c.id} className="cursor-pointer" onClick={() => abrir(c.id)}>
                        <td className="whitespace-nowrap">{dataBR(c.data)}{c.hora ? ` · ${c.hora.slice(0, 5)}` : ""}</td>
                        <td className="font-sans text-rise-fg max-w-[320px] truncate">{c.titulo}</td>
                        <td className="font-sans text-rise-fg-2">{c.canais.map((id) => porId.get(id)?.rotulo).filter(Boolean).join(", ") || "—"}</td>
                        <td className="font-sans text-rise-fg-2">{c.formato_id ? porId.get(c.formato_id)?.rotulo : "—"}</td>
                        <td className="font-sans text-rise-fg-2">{c.objetivo_id ? porId.get(c.objetivo_id)?.rotulo : "—"}</td>
                        <td><Badge variant={atrasado ? "error" : statusInfo(c.status).tom} size="sm">{atrasado ? "Atrasado" : statusInfo(c.status).rotulo}</Badge></td>
                        <td className="font-sans text-rise-fg-2">{c.responsavel?.nome ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Painel>
      )}

      {(aberto || novo) && (
        <ConteudoModal
          key={aberto?.id ?? "novo"}
          conteudo={aberto}
          inicial={novo ?? undefined}
          opcoes={opcoes}
          equipe={equipe}
          podeEditar={podeEditar}
          hoje={hoje}
          onSalvou={async () => { await carregar(); }}
          onFechar={() => { setNovo(null); abrir(null); }}
        />
      )}
      {opcoesAbertas && <OpcoesModal opcoes={opcoes} onMudou={carregar} onFechar={() => setOpcoesAbertas(false)} />}
    </Pagina>
  );
}
