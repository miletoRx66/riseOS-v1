import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Inbox, Plus, Search, Send, TriangleAlert, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Kpis, Kpi, Abas, Painel } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls, botaoPrimarioCls } from "../components/common/estilos";
import { NovaSolicitacaoModal } from "../components/solicitacoes/NovaSolicitacaoModal";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { listarSolicitacoes, mensagemErro, type SolicitacaoDB } from "../../lib/services/solicitacoes";
import {
  CATEGORIA_SOLICITACAO, PRIORIDADE_SOLICITACAO, STATUS_EM_ABERTO, STATUS_SOLICITACAO,
  filtrarPorAba, formatarDataCurta, solicitacaoAtrasada,
  type AbaSolicitacoes, type StatusSolicitacao,
} from "../../lib/solicitacoes";
import { hojeISO } from "../../lib/indicadoresTarefas";

type FiltroSituacao = "em_aberto" | "todas" | StatusSolicitacao;

export default function Solicitacoes() {
  const { usuario, podeEditar } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [lista, setLista] = useState<SolicitacaoDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaSolicitacoes>("recebidas");
  const [situacao, setSituacao] = useState<FiltroSituacao>("em_aberto");
  const [area, setArea] = useState("todas");
  const [busca, setBusca] = useState("");
  const [novaAberta, setNovaAberta] = useState(false);

  const eu = usuario?.id ?? "";
  const isAdmin = !!usuario?.isAdmin;
  const hoje = hojeISO();

  const carregar = () => {
    setCarregando(true);
    Promise.all([listarSolicitacoes(), getDepartamentos()])
      .then(([s, d]) => {
        setLista(s);
        setDepartamentos(d);
        setErro(null);
      })
      .catch((e) => setErro(mensagemErro(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  // Quem não atende nenhuma área começa nas enviadas
  const atendoAlguma = isAdmin || departamentos.some((d) => podeEditar(d.id));
  useEffect(() => {
    if (!carregando && !atendoAlguma) setAba("enviadas");
  }, [carregando, atendoAlguma]);

  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (id: string | null) => (id ? m.get(id) ?? id : "—");
  }, [departamentos]);

  const daAba = useMemo(() => filtrarPorAba(lista, aba, eu, podeEditar), [lista, aba, eu, podeEditar]);

  const visiveis = daAba.filter((s) => {
    if (situacao === "em_aberto" && !STATUS_EM_ABERTO.includes(s.status)) return false;
    if (situacao !== "em_aberto" && situacao !== "todas" && s.status !== situacao) return false;
    if (area !== "todas" && s.departamento_destino !== area) return false;
    const q = busca.trim().toLowerCase();
    if (q && !`#${s.numero} ${s.titulo} ${s.solicitante?.nome ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const recebidas = filtrarPorAba(lista, "recebidas", eu, podeEditar);
  const enviadas = filtrarPorAba(lista, "enviadas", eu, podeEditar);
  const emAberto = (l: SolicitacaoDB[]) => l.filter((s) => STATUS_EM_ABERTO.includes(s.status));
  const trintaDias = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const kpi = {
    recebidas: emAberto(recebidas).length,
    enviadas: emAberto(enviadas).length,
    atrasadas: recebidas.filter((s) => solicitacaoAtrasada(s, hoje)).length,
    concluidas: recebidas.filter((s) => s.status === "concluida" && (s.concluido_em ?? "") >= trintaDias).length,
  };

  const abas: { valor: AbaSolicitacoes; label: string; contador?: number }[] = [
    ...(atendoAlguma ? [{ valor: "recebidas" as const, label: "Para minhas áreas", contador: kpi.recebidas }] : []),
    { valor: "enviadas", label: "Que eu pedi", contador: kpi.enviadas },
    ...(isAdmin ? [{ valor: "todas" as const, label: "Todas" }] : []),
  ];

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Solicitações"
        descricao="Peça algo a outra área e acompanhe até a resolução"
        acoes={
          <button type="button" onClick={() => setNovaAberta(true)} className={botaoPrimarioCls}>
            <Plus size={16} /> Nova solicitação
          </button>
        }
      />

      <Kpis colunas={atendoAlguma ? 4 : 2}>
        {atendoAlguma && <Kpi rotulo="Para minhas áreas" icone={<Inbox size={16} />} valor={kpi.recebidas} apoio="Em aberto" carregando={carregando} />}
        <Kpi rotulo="Que eu pedi" icone={<Send size={16} />} valor={kpi.enviadas} apoio="Em aberto" carregando={carregando} />
        {atendoAlguma && (
          <Kpi
            rotulo="Atrasadas"
            icone={<TriangleAlert size={16} />}
            valor={kpi.atrasadas}
            tom={kpi.atrasadas ? "neg" : undefined}
            apoio="Prazo vencido nas minhas áreas"
            carregando={carregando}
          />
        )}
        {atendoAlguma && <Kpi rotulo="Concluídas" icone={<CheckCircle2 size={16} />} valor={kpi.concluidas} apoio="Nos últimos 30 dias" carregando={carregando} />}
      </Kpis>

      <Painel flush>
        <Abas<AbaSolicitacoes> abas={abas} valor={aba} onChange={setAba} className="px-4 sm:px-5" />

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap p-4">
          <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-bg border border-rise-line-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 w-full sm:w-72 transition-colors">
            <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
            <span className="sr-only">Buscar solicitações</span>
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por número, título ou pessoa"
              className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]"
            />
          </label>
          <select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value as FiltroSituacao)} className={filtroCls}>
            <option value="em_aberto">Em aberto</option>
            <option value="todas">Todas as situações</option>
            {(Object.keys(STATUS_SOLICITACAO) as StatusSolicitacao[]).map((s) => (
              <option key={s} value={s}>{STATUS_SOLICITACAO[s].rotulo}</option>
            ))}
          </select>
          <select aria-label="Área" value={area} onChange={(e) => setArea(e.target.value)} className={filtroCls}>
            <option value="todas">Todas as áreas</option>
            {departamentos.map((d) => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>
          <span className="ml-auto num text-rise-fg-3 text-[12px]">
            {visiveis.length} {visiveis.length === 1 ? "solicitação" : "solicitações"}
          </span>
        </div>

        {carregando ? (
          <div className="flex flex-col gap-2 p-4 pt-0">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}
          </div>
        ) : erro ? (
          <div className="p-4 pt-0">
            <Alert tone="error" title="Não foi possível carregar as solicitações.">
              <p className="mb-3">{erro}</p>
              <Button size="sm" variant="secondary" onClick={carregar}>Tentar de novo</Button>
            </Alert>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="p-4 pt-0">
            <EmptyState
              compact
              icon={<Inbox size={20} />}
              title={aba === "enviadas" ? "Você não tem solicitações aqui" : "Nada por aqui"}
              description={situacao === "em_aberto" ? "Nenhuma solicitação em aberto com esses filtros." : "Nenhuma solicitação com esses filtros."}
              action={aba === "enviadas" ? { label: "Nova solicitação", onClick: () => setNovaAberta(true) } : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela min-w-[880px]">
              <thead>
                <tr>
                  <th className="w-16">Nº</th>
                  <th>Solicitação</th>
                  <th>Área</th>
                  <th>Quem pediu</th>
                  <th>Responsável</th>
                  <th>Prioridade</th>
                  <th>Situação</th>
                  <th>Prazo</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((s) => {
                  const atrasada = solicitacaoAtrasada(s, hoje);
                  const abrir = () => navigate(`/solicitacoes/${s.id}`);
                  return (
                    <tr
                      key={s.id}
                      className="cursor-pointer"
                      onClick={abrir}
                      onKeyDown={(e) => { if (e.key === "Enter") abrir(); }}
                      tabIndex={0}
                      aria-label={`Abrir solicitação ${s.numero}: ${s.titulo}`}
                    >
                      <td className="text-rise-fg-3">#{s.numero}</td>
                      <td>
                        <span className="block font-sans font-medium text-rise-fg max-w-[340px] truncate">{s.titulo}</span>
                        <span className="block font-sans text-rise-fg-3 text-[12px] mt-0.5">{CATEGORIA_SOLICITACAO[s.categoria]}</span>
                      </td>
                      <td className="font-sans text-rise-fg-2">{nomeArea(s.departamento_destino)}</td>
                      <td className="font-sans text-rise-fg-2">{s.solicitante_id === eu ? "Você" : s.solicitante?.nome ?? "—"}</td>
                      <td className="font-sans text-rise-fg-2">
                        {s.responsavel ? (s.responsavel_id === eu ? "Você" : s.responsavel.nome) : <span className="text-rise-fg-3">Ninguém ainda</span>}
                      </td>
                      <td><Badge variant={PRIORIDADE_SOLICITACAO[s.prioridade].tom}>{PRIORIDADE_SOLICITACAO[s.prioridade].rotulo}</Badge></td>
                      <td><Badge variant={STATUS_SOLICITACAO[s.status].tom}>{STATUS_SOLICITACAO[s.status].rotulo}</Badge></td>
                      <td className={atrasada ? "text-neg" : "text-rise-fg-2"}>
                        {s.prazo ? formatarDataCurta(s.prazo) : <span className="text-rise-fg-3">—</span>}
                        {atrasada && <span className="block font-sans text-[11px]">Atrasada</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      {novaAberta && (
        <NovaSolicitacaoModal
          departamentos={departamentos}
          onFechar={() => setNovaAberta(false)}
          onCriada={(s) => {
            setNovaAberta(false);
            toast.success(`Solicitação #${s.numero} enviada para ${nomeArea(s.departamento_destino)}`);
            navigate(`/solicitacoes/${s.id}`);
          }}
        />
      )}
    </Pagina>
  );
}
