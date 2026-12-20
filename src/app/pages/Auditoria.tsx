import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router";
import { ChevronDown, ChevronRight, Download, History, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Pagina, CabecalhoPagina, Painel } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls } from "../components/common/estilos";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { listarAuditoria, POR_PAGINA, type RegistroAuditoria } from "../../lib/services/auditoria";
import { ACOES, TABELAS, auditoriaParaCsv, descreverAlteracoes, type AcaoAuditoria } from "../../lib/auditoria";
import { hojeISO } from "../../lib/indicadoresTarefas";

const PERIODOS = [
  { dias: 1, rotulo: "Últimas 24 horas" },
  { dias: 7, rotulo: "Últimos 7 dias" },
  { dias: 30, rotulo: "Últimos 30 dias" },
  { dias: 90, rotulo: "Últimos 90 dias" },
  { dias: 365, rotulo: "Último ano" },
];

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function Auditoria() {
  const { usuario } = useAuth();
  const [registros, setRegistros] = useState<RegistroAuditoria[]>([]);
  const [pessoas, setPessoas] = useState<UsuarioDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);

  const [dias, setDias] = useState(7);
  const [quem, setQuem] = useState("");
  const [tabela, setTabela] = useState("");
  const [acao, setAcao] = useState<"" | AcaoAuditoria>("");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");

  const filtros = useMemo(
    () => ({
      desde: new Date(Date.now() - dias * 86_400_000).toISOString(),
      usuario: quem || undefined,
      tabela: tabela || undefined,
      acao: acao || undefined,
      busca: buscaAplicada || undefined,
    }),
    [dias, quem, tabela, acao, buscaAplicada],
  );

  useEffect(() => {
    if (!usuario?.isAdmin) return;
    Promise.all([getUsuarios(), getDepartamentos()]).then(([u, d]) => {
      setPessoas(u);
      setDepartamentos(d);
    }).catch(() => {});
  }, [usuario?.isAdmin]);

  useEffect(() => {
    if (!usuario?.isAdmin) return;
    setCarregando(true);
    listarAuditoria(filtros)
      .then((r) => {
        setRegistros(r);
        setTemMais(r.length === POR_PAGINA);
        setErro(null);
      })
      .catch((e) => setErro(e?.message ?? "Erro desconhecido"))
      .finally(() => setCarregando(false));
  }, [filtros, usuario?.isAdmin]);

  const nomePessoa = useMemo(() => {
    const m = new Map(pessoas.map((p) => [p.id, p.nome]));
    return (id: string) => m.get(id);
  }, [pessoas]);
  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (id: string | null) => (id ? m.get(id) ?? id : null);
  }, [departamentos]);
  const pessoaOuArea = (id: string) => nomePessoa(id) ?? nomeArea(id) ?? undefined;

  if (!usuario) return null;
  if (!usuario.isAdmin) return <Navigate to="/" replace />;

  const carregarMais = async () => {
    const ultimo = registros[registros.length - 1];
    if (!ultimo) return;
    setCarregandoMais(true);
    try {
      const r = await listarAuditoria(filtros, ultimo.id);
      setRegistros((l) => [...l, ...r]);
      setTemMais(r.length === POR_PAGINA);
    } finally {
      setCarregandoMais(false);
    }
  };

  const exportar = () => {
    const csv = auditoriaParaCsv(
      registros.map((r) => ({
        criado_em: r.criado_em,
        acao: r.acao,
        tabela: r.tabela,
        resumo: r.resumo,
        usuario: r.usuario?.nome ?? null,
        departamento: nomeArea(r.departamento_id),
        mudancas: descreverAlteracoes(r.acao, r.alteracoes, pessoaOuArea),
      })),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `auditoria-${hojeISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Auditoria"
        descricao="Quem criou, alterou, excluiu ou restaurou o quê — registrado automaticamente pelo banco"
        acoes={
          <Button variant="secondary" onClick={exportar} disabled={!registros.length}>
            <Download size={16} /> Exportar CSV
          </Button>
        }
      />

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <form
          className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 w-full sm:w-64 transition-colors"
          onSubmit={(e) => { e.preventDefault(); setBuscaAplicada(busca.trim()); }}
          role="search"
        >
          <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
          <input
            type="search"
            aria-label="Buscar pelo nome do item"
            value={busca}
            onChange={(e) => { setBusca(e.target.value); if (!e.target.value) setBuscaAplicada(""); }}
            placeholder="Buscar item (Enter)"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]"
          />
        </form>
        <select aria-label="Período" value={dias} onChange={(e) => setDias(Number(e.target.value))} className={filtroCls}>
          {PERIODOS.map((p) => <option key={p.dias} value={p.dias}>{p.rotulo}</option>)}
        </select>
        <select aria-label="Pessoa" value={quem} onChange={(e) => setQuem(e.target.value)} className={filtroCls}>
          <option value="">Todas as pessoas</option>
          {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <select aria-label="Tipo de item" value={tabela} onChange={(e) => setTabela(e.target.value)} className={filtroCls}>
          <option value="">Todos os tipos</option>
          {Object.entries(TABELAS).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
        </select>
        <select aria-label="Ação" value={acao} onChange={(e) => setAcao(e.target.value as typeof acao)} className={filtroCls}>
          <option value="">Todas as ações</option>
          {(Object.keys(ACOES) as AcaoAuditoria[]).map((a) => <option key={a} value={a}>{ACOES[a].rotulo}</option>)}
        </select>
      </div>

      {carregando ? (
        <div className="flex flex-col gap-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : erro ? (
        <Alert tone="error" title="Não foi possível carregar a auditoria.">{erro}</Alert>
      ) : registros.length === 0 ? (
        <EmptyState
          icon={<History size={20} />}
          title="Nenhum registro no período"
          description="O registro começou a valer quando esta versão foi instalada; o que aconteceu antes não aparece aqui."
        />
      ) : (
        <Painel flush>
          <div className="overflow-x-auto">
            <table className="tabela min-w-[860px]">
              <thead>
                <tr>
                  <th className="w-8"><span className="sr-only">Detalhes</span></th>
                  <th>Quando</th>
                  <th>Pessoa</th>
                  <th>Ação</th>
                  <th>Item</th>
                  <th>Área</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => {
                  const mudancas = descreverAlteracoes(r.acao, r.alteracoes, pessoaOuArea);
                  const tab = TABELAS[r.tabela];
                  const rota = tab?.rota && r.acao !== "excluiu" && r.acao !== "lixeira" ? tab.rota(r.registro_id) : null;
                  const expansivel = mudancas.length > 0;
                  const isAberto = aberto === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr
                        className={expansivel ? "cursor-pointer" : ""}
                        onClick={() => expansivel && setAberto(isAberto ? null : r.id)}
                      >
                        <td className="text-rise-fg-3">
                          {expansivel && (
                            <button
                              type="button"
                              aria-expanded={isAberto}
                              aria-label={isAberto ? "Esconder mudanças" : "Ver mudanças"}
                              onClick={(e) => { e.stopPropagation(); setAberto(isAberto ? null : r.id); }}
                              className="size-6 grid place-items-center rounded-[6px] hover:bg-rise-hover"
                            >
                              {isAberto ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-rise-fg-2">{dataHora(r.criado_em)}</td>
                        <td className="font-sans">{r.usuario?.nome ?? <span className="text-rise-fg-3">Sistema</span>}</td>
                        <td>
                          <Badge variant={ACOES[r.acao]?.tom ?? "default"}>{ACOES[r.acao]?.rotulo ?? r.acao}</Badge>
                          {expansivel && (
                            <span className="block font-sans text-rise-fg-3 text-[12px] mt-1">
                              {mudancas.length === 1 ? mudancas[0].campo : `${mudancas.length} campos`}
                            </span>
                          )}
                        </td>
                        <td className="font-sans max-w-[320px]">
                          <span className="block text-rise-fg-3 text-[12px]">{tab?.rotulo ?? r.tabela}</span>
                          {rota ? (
                            <Link to={rota} onClick={(e) => e.stopPropagation()} className="block truncate text-rise-fg hover:text-brand">
                              {r.resumo || "—"}
                            </Link>
                          ) : (
                            <span className="block truncate text-rise-fg">{r.resumo || "—"}</span>
                          )}
                        </td>
                        <td className="font-sans text-rise-fg-2">{nomeArea(r.departamento_id) ?? "—"}</td>
                      </tr>
                      {isAberto && (
                        <tr className="hover:!bg-transparent">
                          <td />
                          <td colSpan={5} className="!pt-0">
                            <ul className="flex flex-col gap-1.5 rounded-[10px] bg-rise-bg border border-rise-line p-3">
                              {mudancas.map((m) => (
                                <li key={m.campo} className="font-sans text-[13px] grid grid-cols-[140px_1fr] gap-3">
                                  <span className="text-rise-fg-3">{m.campo}</span>
                                  <span className="text-rise-fg break-words">
                                    <span className="text-rise-fg-3 line-through decoration-rise-fg-4">{m.de}</span>
                                    <span className="text-rise-fg-3 mx-1.5">→</span>
                                    {m.para}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {temMais && (
            <div className="flex justify-center p-4 border-t border-rise-line">
              <Button variant="secondary" size="sm" loading={carregandoMais} onClick={carregarMais}>Carregar mais</Button>
            </div>
          )}
        </Painel>
      )}
    </Pagina>
  );
}
