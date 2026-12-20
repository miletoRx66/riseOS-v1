import { useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { Check, NotebookPen, Plus, Search, UserPlus, Users, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Painel, Kpis, Kpi, Abas } from "../components/common/Pagina";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Modal } from "../components/common/Modal";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { filtroCls } from "../components/common/estilos";
import { FichaColaborador, dataBR } from "../components/rh/FichaColaborador";
import { NovoRegistro } from "../components/rh/NovoRegistro";
import {
  GRAVIDADES, REGIMES, SITUACOES, STATUS_AUSENCIA, TIPOS_AUSENCIA, TIPOS_REGISTRO, ausenteEm, diasAusencia, indicadoresRH, tempoDeCasa,
  type Regime, type Situacao, type StatusAusencia, type TipoAusencia, type TipoRegistro,
} from "../../lib/rh";
import { isoLocal } from "../../lib/releases";
import {
  decidirAusencia, importarUsuarios, lancarAusencia, listarAusencias, listarColaboradores, listarRegistros, mensagemErroRH,
  type Ausencia, type Colaborador, type RegistroRH,
} from "../../lib/services/rh";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";

type Aba = "dashboard" | "colaboradores" | "ausencias" | "log";

export default function RH() {
  const { usuario } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const hoje = isoLocal(new Date());
  const aba = (params.get("aba") as Aba) || "dashboard";
  const setAba = (a: Aba) => { const p = new URLSearchParams(params); p.set("aba", a); setParams(p, { replace: true }); };

  const [colabs, setColabs] = useState<Colaborador[]>([]);
  const [ausencias, setAusencias] = useState<Ausencia[]>([]);
  const [registros, setRegistros] = useState<RegistroRH[]>([]);
  const [deptos, setDeptos] = useState<DepartamentoDB[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [ficha, setFicha] = useState<Colaborador | "nova" | null>(null);
  const [novoRegistro, setNovoRegistro] = useState<{ colaboradorId?: string } | null>(null);
  const [lancando, setLancando] = useState<{ colaborador_id: string; tipo: TipoAusencia; inicio: string; fim: string; observacao: string } | null>(null);
  const [recusando, setRecusando] = useState<{ id: string; motivo: string } | null>(null);

  const [busca, setBusca] = useState("");
  const [area, setArea] = useState("");
  const [regime, setRegime] = useState("");
  const [situacao, setSituacao] = useState<"ativos" | "" | Situacao>("ativos");
  const [statusAus, setStatusAus] = useState<"" | StatusAusencia>("");
  const [tipoReg, setTipoReg] = useState<"" | TipoRegistro>("");

  const carregar = () =>
    Promise.all([listarColaboradores(), listarAusencias(), listarRegistros()])
      .then(([c, a, r]) => { setColabs(c); setAusencias(a); setRegistros(r); setErro(null); })
      .catch((e) => setErro(mensagemErroRH(e)))
      .finally(() => setCarregando(false));
  useEffect(() => {
    if (!usuario?.isAdmin) return;
    carregar();
    getDepartamentos().then(setDeptos).catch(() => {});
    getUsuarios().then(setUsuarios).catch(() => {});
  }, [usuario?.isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const nomeArea = useMemo(() => new Map(deptos.map((d) => [d.id, d.nome.trim()])), [deptos]);
  const colabPorId = useMemo(() => new Map(colabs.map((c) => [c.id, c])), [colabs]);
  const nomeAus = (a: Ausencia) => a.usuario?.nome ?? (a.colaborador_id ? colabPorId.get(a.colaborador_id)?.nome : null) ?? "—";
  const k = indicadoresRH(colabs, ausencias, hoje);

  if (!usuario) return null;
  if (!usuario.isAdmin) return <Navigate to="/ausencias" replace />;

  const filtrados = colabs.filter((c) =>
    (!busca || c.nome.toLowerCase().includes(busca.toLowerCase()) || (c.cargo ?? "").toLowerCase().includes(busca.toLowerCase()))
    && (!area || c.departamento_id === area) && (!regime || c.regime === regime)
    && (situacao === "ativos" ? c.situacao !== "desligado" : !situacao || c.situacao === situacao));

  const ausFiltradas = ausencias.filter((a) => !statusAus || a.status === statusAus);
  const pendentes = ausencias.filter((a) => a.status === "pendente");
  const ausentesHoje = ausencias.filter((a) => ausenteEm(a, hoje));
  const proximas = ausencias.filter((a) => a.status === "aprovada" && a.inicio > hoje).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 8);

  const decidir = async (id: string, status: StatusAusencia, motivo?: string) => {
    try { await decidirAusencia(id, status, motivo); await carregar(); toast.success(status === "aprovada" ? "Ausência aprovada" : "Ausência recusada"); setRecusando(null); }
    catch (e) { toast.error(mensagemErroRH(e)); }
  };

  const LinhaAusencia = ({ a, acoes = false }: { a: Ausencia; acoes?: boolean }) => (
    <li className="py-2.5 flex items-center gap-3 flex-wrap text-[13px]">
      <span className="size-2 rounded-full flex-shrink-0" style={{ backgroundColor: TIPOS_AUSENCIA[a.tipo].cor }} />
      <span className="text-rise-fg font-medium min-w-[140px]">{nomeAus(a)}</span>
      <span className="text-rise-fg-2">{TIPOS_AUSENCIA[a.tipo].rotulo} · {dataBR(a.inicio)} a {dataBR(a.fim)} · {diasAusencia(a.inicio, a.fim)} dia(s)</span>
      {a.observacao && <span className="text-rise-fg-3 truncate max-w-[280px]" title={a.observacao}>“{a.observacao}”</span>}
      <span className="ml-auto flex items-center gap-2">
        {acoes && a.status === "pendente" ? (
          <>
            <Button size="sm" onClick={() => decidir(a.id, "aprovada")}><Check size={14} /> Aprovar</Button>
            <Button size="sm" variant="secondary" onClick={() => setRecusando({ id: a.id, motivo: "" })}><X size={14} /> Recusar</Button>
          </>
        ) : <Badge variant={STATUS_AUSENCIA[a.status].tom} size="sm">{STATUS_AUSENCIA[a.status].rotulo}</Badge>}
      </span>
    </li>
  );

  return (
    <Pagina>
      <CabecalhoPagina titulo="RH" descricao="Colaboradores, ausências e log de RH — visível só para admins"
        acoes={
          <>
            <Button variant="secondary" onClick={() => setNovoRegistro({})} disabled={!colabs.length}><NotebookPen size={16} /> Registrar no log</Button>
            <Button onClick={() => setFicha("nova")}><UserPlus size={16} /> Nova ficha</Button>
          </>
        } />

      <Abas<Aba> valor={aba} onChange={setAba} abas={[
        { valor: "dashboard", label: "Dashboard" },
        { valor: "colaboradores", label: "Colaboradores", contador: k.ativos },
        { valor: "ausencias", label: "Ausências", contador: k.pendentes || undefined },
        { valor: "log", label: "Log de RH" },
      ]} />

      {erro && <Alert tone="error" title="Não foi possível carregar o RH.">{erro}</Alert>}

      {carregando ? <Skeleton className="h-80" /> : aba === "dashboard" ? (
        <>
          {colabs.length === 0 && (
            <Alert tone="info" title="Comece pelas fichas">
              Crie as fichas à mão ou traga os usuários do RiseOS de uma vez.{" "}
              <button type="button" className="font-semibold underline" onClick={async () => {
                try { const n = await importarUsuarios(); await carregar(); toast.success(`${n} ficha(s) criada(s)`); }
                catch (e) { toast.error(mensagemErroRH(e)); }
              }}>Importar usuários do RiseOS</button>
            </Alert>
          )}
          <Kpis colunas={5}>
            <Kpi rotulo="Colaboradores ativos" valor={k.ativos} apoio={k.afastados ? `${k.afastados} afastado(s)` : "Nenhum afastado"} />
            <Kpi rotulo="Ausentes hoje" valor={k.ausentesHoje} apoio="Ausências aprovadas" />
            <Kpi rotulo="Pedidos pendentes" valor={k.pendentes} apoio="Aguardando aprovação" tom={k.pendentes ? "warn" : undefined} />
            <Kpi rotulo="Admissões" valor={k.admissoes90} apoio="Últimos 90 dias" />
            <Kpi rotulo="Desligamentos" valor={k.desligamentos12m} apoio="Últimos 12 meses" />
          </Kpis>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Painel titulo="Pedidos pendentes" descricao="Aprove ou recuse; a pessoa recebe o aviso no sino">
              {pendentes.length === 0 ? <p className="text-rise-fg-3 text-[13px]">Nenhum pedido pendente.</p> : (
                <ul className="flex flex-col divide-y divide-rise-line">{pendentes.map((a) => <LinhaAusencia key={a.id} a={a} acoes />)}</ul>
              )}
            </Painel>
            <Painel titulo="Ausentes hoje e próximas ausências">
              {ausentesHoje.length + proximas.length === 0 ? <p className="text-rise-fg-3 text-[13px]">Ninguém ausente hoje e nada aprovado à frente.</p> : (
                <ul className="flex flex-col divide-y divide-rise-line">
                  {[...ausentesHoje, ...proximas].map((a) => <LinhaAusencia key={a.id} a={a} />)}
                </ul>
              )}
            </Painel>
            <Painel titulo="Por área">
              <ul className="flex flex-col gap-2 text-[13px]">
                {[...k.porArea.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => (
                  <li key={id || "sem"} className="flex items-center gap-3">
                    <span className="text-rise-fg w-40 truncate">{id ? nomeArea.get(id) ?? id : "Sem área"}</span>
                    <span className="flex-1 h-2 rounded-full bg-rise-raised overflow-hidden"><span className="block h-full bg-brand" style={{ width: `${(n / Math.max(1, k.ativos)) * 100}%` }} /></span>
                    <span className="text-rise-fg-2 font-data num w-6 text-right">{n}</span>
                  </li>
                ))}
              </ul>
            </Painel>
            <Painel titulo="Por regime">
              <ul className="flex flex-wrap gap-2">
                {[...k.porRegime.entries()].map(([r, n]) => <li key={r}><Badge>{REGIMES[r]} · {n}</Badge></li>)}
              </ul>
            </Painel>
          </div>
        </>
      ) : aba === "colaboradores" ? (
        <>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand w-full sm:w-60">
              <Search size={15} className="text-rise-fg-3" aria-hidden />
              <input type="search" aria-label="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou cargo"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]" />
            </label>
            <select aria-label="Área" value={area} onChange={(e) => setArea(e.target.value)} className={filtroCls}>
              <option value="">Todas as áreas</option>{deptos.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
            </select>
            <select aria-label="Regime" value={regime} onChange={(e) => setRegime(e.target.value)} className={filtroCls}>
              <option value="">Todos os regimes</option>{(Object.keys(REGIMES) as Regime[]).map((r) => <option key={r} value={r}>{REGIMES[r]}</option>)}
            </select>
            <select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)} className={filtroCls}>
              <option value="ativos">Ativos e afastados</option><option value="">Todos</option>
              {(Object.keys(SITUACOES) as Situacao[]).map((s) => <option key={s} value={s}>{SITUACOES[s].rotulo}</option>)}
            </select>
            <Button variant="secondary" size="sm" className="sm:ml-auto" onClick={async () => {
              try { const n = await importarUsuarios(); await carregar(); toast.success(n ? `${n} ficha(s) criada(s)` : "Todos os usuários já têm ficha"); }
              catch (e) { toast.error(mensagemErroRH(e)); }
            }}><Users size={14} /> Importar usuários do RiseOS</Button>
          </div>
          {filtrados.length === 0 ? <EmptyState icon={<Users size={20} />} title="Nenhum colaborador" /> : (
            <Painel flush>
              <div className="overflow-x-auto">
                <table className="tabela min-w-[860px]">
                  <thead><tr><th>Nome</th><th>Cargo</th><th>Área</th><th>Regime</th><th>Gestor</th><th>Admissão</th><th>Situação</th></tr></thead>
                  <tbody>
                    {filtrados.map((c) => (
                      <tr key={c.id} className="cursor-pointer" onClick={() => setFicha(c)}>
                        <td className="font-sans text-rise-fg">{c.nome}{!c.usuario_id && <span className="block text-rise-fg-3 text-[11px]">sem login</span>}</td>
                        <td className="font-sans text-rise-fg-2">{c.cargo ?? "—"}</td>
                        <td className="font-sans text-rise-fg-2">{c.departamento_id ? nomeArea.get(c.departamento_id) ?? c.departamento_id : "—"}</td>
                        <td className="font-sans">{REGIMES[c.regime]}</td>
                        <td className="font-sans text-rise-fg-2">{c.gestor_id ? colabPorId.get(c.gestor_id)?.nome ?? "—" : "—"}</td>
                        <td>{dataBR(c.admissao)}{c.admissao && <span className="block text-rise-fg-3 text-[11px] font-sans">{tempoDeCasa(c.admissao, c.desligamento ?? hoje)}</span>}</td>
                        <td><Badge variant={SITUACOES[c.situacao].tom} size="sm">{SITUACOES[c.situacao].rotulo}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Painel>
          )}
        </>
      ) : aba === "ausencias" ? (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <select aria-label="Situação" value={statusAus} onChange={(e) => setStatusAus(e.target.value as typeof statusAus)} className={filtroCls}>
              <option value="">Todas</option>{(Object.keys(STATUS_AUSENCIA) as StatusAusencia[]).map((s) => <option key={s} value={s}>{STATUS_AUSENCIA[s].rotulo}</option>)}
            </select>
            <Button size="sm" className="sm:ml-auto" disabled={!colabs.length}
              onClick={() => setLancando({ colaborador_id: "", tipo: "ferias", inicio: hoje, fim: hoje, observacao: "" })}>
              <Plus size={14} /> Lançar ausência
            </Button>
          </div>
          {ausFiltradas.length === 0 ? <EmptyState icon={<Users size={20} />} title="Nenhuma ausência" description="Os pedidos feitos em Minhas ausências aparecem aqui." /> : (
            <Painel><ul className="flex flex-col divide-y divide-rise-line">{ausFiltradas.map((a) => <LinhaAusencia key={a.id} a={a} acoes />)}</ul></Painel>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <select aria-label="Tipo" value={tipoReg} onChange={(e) => setTipoReg(e.target.value as typeof tipoReg)} className={filtroCls}>
              <option value="">Todos os tipos</option>{(Object.keys(TIPOS_REGISTRO) as TipoRegistro[]).map((t) => <option key={t} value={t}>{TIPOS_REGISTRO[t].rotulo}</option>)}
            </select>
            <span className="text-rise-fg-3 text-[12px]">Registros não podem ser alterados nem apagados.</span>
          </div>
          {registros.filter((r) => !tipoReg || r.tipo === tipoReg).length === 0 ? (
            <EmptyState icon={<NotebookPen size={20} />} title="Nenhum registro" />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {registros.filter((r) => !tipoReg || r.tipo === tipoReg).map((r) => (
                <li key={r.id} className="rounded-[12px] border border-rise-line-2 bg-rise-surface p-4 text-[13px]">
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <button type="button" className="text-rise-fg font-semibold hover:text-brand" onClick={() => { const c = colabPorId.get(r.colaborador_id); if (c) setFicha(c); }}>
                      {colabPorId.get(r.colaborador_id)?.nome ?? "—"}
                    </button>
                    <Badge variant={TIPOS_REGISTRO[r.tipo].tom} size="sm">{TIPOS_REGISTRO[r.tipo].rotulo}</Badge>
                    {r.gravidade && <Badge variant={GRAVIDADES[r.gravidade].tom} size="sm">{GRAVIDADES[r.gravidade].rotulo}</Badge>}
                    {r.categoria && <span className="text-rise-fg-2">{r.categoria}</span>}
                    <span className="text-rise-fg-3 ml-auto">{dataBR(r.data)} · por {r.autor?.nome ?? "—"}</span>
                  </div>
                  <p className="text-rise-fg whitespace-pre-wrap break-words">{r.descricao}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {ficha && (
        <FichaColaborador key={ficha === "nova" ? "nova" : ficha.id} colaborador={ficha === "nova" ? null : ficha}
          colaboradores={colabs} departamentos={deptos} usuarios={usuarios} ausencias={ausencias} registros={registros} hoje={hoje}
          onSalvou={carregar} onFechar={() => setFicha(null)}
          onNovoRegistro={(id) => { setFicha(null); setNovoRegistro({ colaboradorId: id }); }} />
      )}
      {novoRegistro && (
        <NovoRegistro colaboradores={colabs.filter((c) => c.situacao !== "desligado")} colaboradorId={novoRegistro.colaboradorId} hoje={hoje}
          onSalvou={carregar} onFechar={() => setNovoRegistro(null)} />
      )}
      {recusando && (
        <Modal isOpen onClose={() => setRecusando(null)} title="Recusar ausência" footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setRecusando(null)}>Cancelar</Button>
            <Button variant="danger" disabled={!recusando.motivo.trim()} onClick={() => decidir(recusando.id, "recusada", recusando.motivo.trim())}>Recusar</Button>
          </div>
        }>
          <TextArea label="Motivo (a pessoa vê)" required rows={3} maxLength={500} value={recusando.motivo} onChange={(e) => setRecusando({ ...recusando, motivo: e.target.value })} />
        </Modal>
      )}
      {lancando && (
        <Modal isOpen onClose={() => setLancando(null)} title="Lançar ausência" description="Já entra aprovada (ex.: atestado entregue, férias combinadas)." footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setLancando(null)}>Cancelar</Button>
            <Button disabled={!lancando.colaborador_id || lancando.fim < lancando.inicio} onClick={async () => {
              try {
                await lancarAusencia({ ...lancando, observacao: lancando.observacao.trim() || null });
                setLancando(null); await carregar(); toast.success("Ausência lançada");
              } catch (e) { toast.error(mensagemErroRH(e)); }
            }}>Lançar</Button>
          </div>
        }>
          <div className="flex flex-col gap-4">
            <Select label="Colaborador" required value={lancando.colaborador_id} onChange={(e) => setLancando({ ...lancando, colaborador_id: e.target.value })}
              options={[{ value: "", label: "Escolha" }, ...colabs.filter((c) => c.situacao !== "desligado").map((c) => ({ value: c.id, label: c.nome }))]} />
            <Select label="Tipo" value={lancando.tipo} onChange={(e) => setLancando({ ...lancando, tipo: e.target.value as TipoAusencia })}
              options={(Object.keys(TIPOS_AUSENCIA) as TipoAusencia[]).map((t) => ({ value: t, label: TIPOS_AUSENCIA[t].rotulo }))} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Início" type="date" value={lancando.inicio} onChange={(e) => setLancando({ ...lancando, inicio: e.target.value, fim: lancando.fim < e.target.value ? e.target.value : lancando.fim })} />
              <Input label="Fim" type="date" min={lancando.inicio} value={lancando.fim} onChange={(e) => setLancando({ ...lancando, fim: e.target.value })} />
            </div>
            <TextArea label="Observação" rows={2} maxLength={2000} value={lancando.observacao} onChange={(e) => setLancando({ ...lancando, observacao: e.target.value })} />
          </div>
        </Modal>
      )}
    </Pagina>
  );
}
