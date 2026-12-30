import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Columns3, Download, List, Search, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Pagina, CabecalhoPagina, Kpis, Kpi, Abas, Segmentado, Painel } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls } from "../components/common/estilos";
import { PainelLead } from "../components/leads/PainelLead";
import { OrigensLeads } from "../components/leads/OrigensLeads";
import {
  listarLeads, listarOrigens, listarResponsaveisLeads, mensagemErroLead, type LeadDB, type OrigemLead,
} from "../../lib/services/leads";
import { ETAPAS, emailsRepetidos, etapaInfo, indicadores, leadsParaCsv, type EtapaLead } from "../../lib/leads";
import { hojeISO } from "../../lib/indicadoresTarefas";

type Aba = "leads" | "origens";
type Visao = "funil" | "lista";

const PERIODOS = [
  { valor: "todos", rotulo: "Todo o período", dias: 0 },
  { valor: "7", rotulo: "Últimos 7 dias", dias: 7 },
  { valor: "30", rotulo: "Últimos 30 dias", dias: 30 },
  { valor: "90", rotulo: "Últimos 90 dias", dias: 90 },
];

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

export default function Leads() {
  const { usuario } = useAuth();
  const [params, setParams] = useSearchParams();
  const [leads, setLeads] = useState<LeadDB[]>([]);
  const [origens, setOrigens] = useState<OrigemLead[]>([]);
  const [responsaveis, setResponsaveis] = useState<{ id: string; nome: string }[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("leads");
  const [visao, setVisao] = useState<Visao>(() => {
    try { return (localStorage.getItem("riseos.leads.visao") as Visao) || "funil"; } catch { return "funil"; }
  });
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState("todas");
  const [etapa, setEtapa] = useState<"todas" | EtapaLead>("todas");
  const [periodo, setPeriodo] = useState("todos");
  const [soMeus, setSoMeus] = useState(false);

  const eu = usuario?.id ?? "";
  const perms = usuario?.permissoes ?? [];
  const podeTrabalhar = !!usuario?.isAdmin || ["comercial", "mkt", "ops"].some((d) => perms.includes(`editar-${d}`));

  const carregar = () => {
    setCarregando(true);
    Promise.all([listarLeads(), listarOrigens(), listarResponsaveisLeads()])
      .then(([l, o, r]) => { setLeads(l); setOrigens(o); setResponsaveis(r); setErro(null); })
      .catch((e) => setErro(mensagemErroLead(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const nomeOrigem = useMemo(() => {
    const m = new Map(origens.map((o) => [o.id, o.nome]));
    return (id: string) => m.get(id) ?? "—";
  }, [origens]);

  const abertoId = params.get("lead");
  const aberto = abertoId ? leads.find((l) => l.id === abertoId) ?? null : null;
  const abrir = (id: string | null) =>
    setParams((p) => { if (id) p.set("lead", id); else p.delete("lead"); return p; }, { replace: true });

  if (!usuario) return null;
  if (!podeTrabalhar) {
    return (
      <Pagina estreita>
        <Alert tone="info" title="Leads é uma área do Comercial e do Marketing">
          Peça a um administrador acesso ao Comercial ou ao Marketing para ver e trabalhar os leads.
        </Alert>
      </Pagina>
    );
  }

  const dias = PERIODOS.find((p) => p.valor === periodo)?.dias ?? 0;
  const desde = dias ? new Date(Date.now() - dias * 86_400_000).toISOString() : "";
  const q = busca.trim().toLowerCase();
  const filtrados = leads.filter((l) =>
    (origem === "todas" || l.origem_id === origem) &&
    (!desde || l.criado_em >= desde) &&
    (!soMeus || l.responsavel_id === eu) &&
    (!q || `#${l.numero} ${l.nome ?? ""} ${l.email ?? ""} ${l.telefone ?? ""}`.toLowerCase().includes(q)),
  );
  const daLista = filtrados.filter((l) => etapa === "todas" || l.etapa === etapa);
  const k = indicadores(filtrados);
  const repetidos = emailsRepetidos(leads);

  const mudou = (l: LeadDB) => setLeads((lista) => lista.map((x) => (x.id === l.id ? l : x)));

  const exportar = () => {
    const csv = leadsParaCsv(daLista.map((l) => ({
      numero: l.numero, criado_em: l.criado_em, origem: nomeOrigem(l.origem_id), etapa: l.etapa,
      nome: l.nome, email: l.email, telefone: l.telefone, responsavel: l.responsavel?.nome ?? null, dados: l.dados,
    })));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${hojeISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cartao = (l: LeadDB) => (
    <button
      key={l.id}
      type="button"
      onClick={() => abrir(l.id)}
      className="w-full text-left bg-rise-surface border border-rise-line-2 rounded-[12px] p-3 hover:border-rise-line-3 hover:bg-rise-hover transition-colors"
    >
      <p className="text-rise-fg text-[14px] font-semibold truncate">{l.nome || l.email || l.telefone}</p>
      {l.nome && l.email && <p className="text-rise-fg-3 text-[12px] truncate">{l.email}</p>}
      <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-rise-fg-3">
        <span className="truncate">{nomeOrigem(l.origem_id)}</span>
        <span className="num flex-shrink-0">{data(l.criado_em)}</span>
      </div>
      {(l.responsavel || (l.email && repetidos.has(l.email.toLowerCase()))) && (
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {l.responsavel && <Badge size="sm">{l.responsavel_id === eu ? "Você" : l.responsavel.nome.split(" ")[0]}</Badge>}
          {l.email && repetidos.has(l.email.toLowerCase()) && <Badge size="sm" variant="warning">E-mail repetido</Badge>}
        </div>
      )}
    </button>
  );

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Leads"
        descricao="Contatos que chegam pelo site, formulários e planilhas — do primeiro contato até virar cliente"
        acoes={aba === "leads" && (
          <Button variant="secondary" onClick={exportar} disabled={!daLista.length}>
            <Download size={16} /> Exportar CSV
          </Button>
        )}
      />

      <Abas<Aba>
        valor={aba}
        onChange={setAba}
        abas={[
          { valor: "leads", label: "Leads", contador: leads.length },
          { valor: "origens", label: "Origens", contador: origens.length },
        ]}
      />

      {carregando ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
      ) : erro ? (
        <Alert tone="error" title="Não foi possível carregar os leads.">
          <p className="mb-3">{erro}</p>
          <Button size="sm" variant="secondary" onClick={carregar}>Tentar de novo</Button>
        </Alert>
      ) : aba === "origens" ? (
        <OrigensLeads
          origens={origens}
          podeTrabalhar={podeTrabalhar}
          responsaveis={responsaveis}
          onMudou={(o) => setOrigens((l) => (l.some((x) => x.id === o.id) ? l.map((x) => (x.id === o.id ? o : x)) : [...l, o]))}
          onImportou={carregar}
        />
      ) : (
        <>
          <Kpis>
            <Kpi rotulo="Leads" valor={k.total} apoio={periodo === "todos" ? "No total" : PERIODOS.find((p) => p.valor === periodo)?.rotulo} />
            <Kpi
              rotulo="Neste mês"
              valor={k.noMes}
              apoio={k.variacaoMes === null ? "Sem base no mês anterior" : `${k.variacaoMes >= 0 ? "+" : ""}${k.variacaoMes}% vs mês anterior`}
              tom={k.variacaoMes !== null ? (k.variacaoMes >= 0 ? "pos" : "neg") : undefined}
            />
            <Kpi rotulo="Aguardando contato" valor={k.aguardando} tom={k.aguardando ? "warn" : undefined} />
            <Kpi rotulo="Conversão" valor={`${k.taxaConversao}%`} apoio={`${k.convertidos} convertidos`} />
          </Kpis>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 w-full sm:w-64 transition-colors">
              <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
              <span className="sr-only">Buscar leads</span>
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, e-mail, telefone ou nº"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]" />
            </label>
            <select aria-label="Origem" value={origem} onChange={(e) => setOrigem(e.target.value)} className={filtroCls}>
              <option value="todas">Todas as origens</option>
              {origens.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
            <select aria-label="Período" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={filtroCls}>
              {PERIODOS.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
            </select>
            {visao === "lista" && (
              <select aria-label="Etapa" value={etapa} onChange={(e) => setEtapa(e.target.value as typeof etapa)} className={filtroCls}>
                <option value="todas">Todas as etapas</option>
                {ETAPAS.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo}</option>)}
              </select>
            )}
            <label className="inline-flex items-center gap-2 text-[13px] text-rise-fg-2 cursor-pointer">
              <input type="checkbox" className="size-4" checked={soMeus} onChange={(e) => setSoMeus(e.target.checked)} /> Só os meus
            </label>
            <div className="flex-1" />
            <Segmentado<Visao>
              rotulo="Visualização"
              valor={visao}
              onChange={(v) => { setVisao(v); try { localStorage.setItem("riseos.leads.visao", v); } catch { /* sem armazenamento */ } }}
              opcoes={[
                { valor: "funil", label: "Funil", icone: <Columns3 size={15} /> },
                { valor: "lista", label: "Lista", icone: <List size={15} /> },
              ]}
            />
          </div>

          {leads.length === 0 ? (
            <EmptyState
              icon={<UserPlus size={20} />}
              title="Nenhum lead ainda"
              description="Crie uma origem (formulário, site ou planilha) para os leads começarem a chegar."
              action={podeTrabalhar ? { label: "Criar origem", onClick: () => setAba("origens") } : undefined}
            />
          ) : visao === "funil" ? (
            <div className="flex gap-3 overflow-x-auto pb-4">
              {ETAPAS.map((col) => {
                const itens = filtrados.filter((l) => l.etapa === col.valor);
                return (
                  <div key={col.valor} className="flex-shrink-0 flex flex-col" style={{ width: "min(280px, 80vw)" }}>
                    <div className="flex items-center justify-between px-3 h-10 mb-2 rounded-[10px] border bg-rise-surface border-rise-line-2">
                      <span className="flex items-center gap-2 text-[13px] font-semibold text-rise-fg">
                        <span className="size-2 rounded-full" style={{ backgroundColor: col.cor }} aria-hidden /> {col.rotulo}
                      </span>
                      <span className="num inline-flex items-center h-5 px-1.5 rounded-[5px] border bg-neu-bg border-neu-bd text-neu-tx text-[11px] font-semibold">{itens.length}</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {itens.length === 0 ? (
                        <div className="border border-dashed border-rise-line-3 rounded-[12px] p-6 text-center text-rise-fg-3 text-[12px]">Nenhum lead</div>
                      ) : (
                        <>
                          {itens.slice(0, 100).map(cartao)}
                          {itens.length > 100 && <p className="text-rise-fg-3 text-[12px] text-center py-2">+{itens.length - 100} — use a lista ou os filtros</p>}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : daLista.length === 0 ? (
            <EmptyState compact title="Nenhum lead com esses filtros" />
          ) : (
            <Painel flush>
              <div className="overflow-x-auto">
                <table className="tabela min-w-[860px]">
                  <thead>
                    <tr><th>Nº</th><th>Contato</th><th>Origem</th><th>Etapa</th><th>Responsável</th><th>Chegou</th></tr>
                  </thead>
                  <tbody>
                    {daLista.map((l) => {
                      const info = etapaInfo(l.etapa);
                      return (
                        <tr key={l.id} className="cursor-pointer" tabIndex={0} onClick={() => abrir(l.id)}
                          onKeyDown={(e) => { if (e.key === "Enter") abrir(l.id); }}>
                          <td className="text-rise-fg-3">#{l.numero}</td>
                          <td className="font-sans">
                            <span className="block text-rise-fg font-medium">{l.nome || "—"}</span>
                            <span className="block text-rise-fg-3 text-[12px]">{[l.email, l.telefone].filter(Boolean).join(" · ")}</span>
                          </td>
                          <td className="font-sans text-rise-fg-2">{nomeOrigem(l.origem_id)}</td>
                          <td><Badge variant={info.tom}>{info.rotulo}</Badge></td>
                          <td className="font-sans text-rise-fg-2">{l.responsavel ? (l.responsavel_id === eu ? "Você" : l.responsavel.nome) : "—"}</td>
                          <td className="text-rise-fg-2 whitespace-nowrap">{data(l.criado_em)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Painel>
          )}
        </>
      )}

      {aberto && (
        <PainelLead
          lead={aberto}
          origem={nomeOrigem(aberto.origem_id)}
          podeTrabalhar={podeTrabalhar}
          isAdmin={!!usuario?.isAdmin}
          responsaveis={responsaveis}
          eu={eu}
          onMudou={mudou}
          onFechar={() => abrir(null)}
        />
      )}
    </Pagina>
  );
}
