import { useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { ArrowLeftRight, Lock, Plus, ShieldCheck, Upload, UserPlus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Painel, Kpis, Kpi, Abas, Segmentado } from "../components/common/Pagina";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Modal } from "../components/common/Modal";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { Input, Select } from "../components/common/FormFields";
import { ImportarModal, LancamentoModal, PlanoModal, RodadaModal, TitularModal, n } from "../components/captable/ModaisCapTable";
import {
  FREQUENCIAS, TIPOS_MOVIMENTO, TIPOS_TITULAR, converter, formatarCotas, formatarMoeda, formatarPct, marcos, participacoes,
  saldos as calcSaldos, totalCotas, vestido, type Moeda, type TipoTitular,
} from "../../lib/captable";
import { isoLocal } from "../../lib/releases";
import {
  autorizar, carregarTudo, exercer, listarAcesso, cancelarPlano, mensagemErroCT, removerAcesso, salvarConfig, situacaoAcesso,
  type ConfigCT, type Movimento, type PlanoVesting, type Rodada, type SituacaoAcesso, type Titular,
} from "../../lib/services/captable";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";

type Aba = "dashboard" | "captable" | "rodadas" | "vesting" | "config";
const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export default function CapTable() {
  const { usuario } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const hoje = isoLocal(new Date());
  const aba = (params.get("aba") as Aba) || "dashboard";
  const setAba = (a: Aba) => { const p = new URLSearchParams(params); p.set("aba", a); setParams(p, { replace: true }); };

  const [situacao, setSituacao] = useState<SituacaoAcesso | null>(null);
  const [dados, setDados] = useState<{ config: ConfigCT | null; titulares: Titular[]; movimentos: Movimento[]; rodadas: Rodada[]; planos: PlanoVesting[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [moeda, setMoeda] = useState<Moeda>("BRL");
  const [modal, setModal] = useState<
    | { tipo: "titular"; titular: Titular | null } | { tipo: "lancar" } | { tipo: "rodada" } | { tipo: "importar" }
    | { tipo: "plano"; plano: PlanoVesting | null } | { tipo: "exercer"; plano: PlanoVesting } | { tipo: "historico"; titular: Titular }
    | null>(null);

  const carregar = () => carregarTudo().then((d) => { setDados(d); setErro(null); }).catch((e) => setErro(mensagemErroCT(e)));
  const verificar = () => situacaoAcesso().then((s) => { setSituacao(s); if (s.acesso) carregar(); }).catch((e) => setErro(mensagemErroCT(e)));
  useEffect(() => { if (usuario?.isAdmin) verificar(); }, [usuario?.isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = useMemo(() => calcSaldos(dados?.movimentos ?? []), [dados]);
  const pct = useMemo(() => participacoes(s), [s]);
  const total = totalCotas(s);
  const cfg = dados?.config ?? { empresa: "", valuation: 0, cotacao_usd: 5, btc_usd: 100000, atualizado_em: "" };
  const porCota = total > 0 ? cfg.valuation / total : 0;
  const naoExercidas = (dados?.planos ?? []).filter((p) => p.status === "ativo").reduce((a, p) => a + (p.cotas_outorgadas - p.cotas_exercidas), 0);
  const diluido = total + naoExercidas;
  const outorgaPorTitular = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of dados?.planos ?? []) if (p.status === "ativo") m.set(p.socio_id, (m.get(p.socio_id) ?? 0) + p.cotas_outorgadas - p.cotas_exercidas);
    return m;
  }, [dados]);
  const nome = useMemo(() => new Map((dados?.titulares ?? []).map((t) => [t.id, t.nome])), [dados]);
  const din = (brl: number, compacto = false) => formatarMoeda(converter(brl, moeda, cfg), moeda, compacto);

  if (!usuario) return null;
  if (!usuario.isAdmin) return <Navigate to="/" replace />;
  if (!situacao) return <Pagina><Skeleton className="h-64" />{erro && <Alert tone="error" title="Erro">{erro}</Alert>}</Pagina>;

  if (!situacao.acesso) {
    return (
      <Pagina>
        <CabecalhoPagina titulo="Cap Table" descricao="Quadro societário, rodadas e vesting" />
        {situacao.lista_vazia ? (
          <Painel titulo={<><ShieldCheck size={16} /> Ativar a Cap Table</>}>
            <p className="text-rise-fg-2 text-[14px] mb-4">
              A Cap Table só é vista por uma lista de pessoas autorizadas (todas precisam ser admins). Ninguém está na lista ainda:
              ao ativar, você entra como a primeira pessoa e pode autorizar as demais em Configurações.
            </p>
            <Button onClick={async () => {
              try { await autorizar(usuario.id); await verificar(); toast.success("Cap Table ativada"); }
              catch (e) { toast.error(mensagemErroCT(e)); }
            }}><ShieldCheck size={16} /> Ativar e me autorizar</Button>
          </Painel>
        ) : (
          <EmptyState icon={<Lock size={20} />} title="Acesso restrito"
            description="A Cap Table é vista só pelas pessoas autorizadas. Peça a quem já tem acesso para incluir você em Configurações." />
        )}
      </Pagina>
    );
  }

  const titularesOrdenados = [...(dados?.titulares ?? [])].sort((a, b) => (s.get(b.id) ?? 0) - (s.get(a.id) ?? 0));

  return (
    <Pagina>
      <CabecalhoPagina titulo="Cap Table" descricao={`${cfg.empresa || "Empresa"} · visível só para pessoas autorizadas`}
        acoes={
          <>
            <Segmentado<Moeda> rotulo="Moeda" valor={moeda} onChange={setMoeda}
              opcoes={[{ valor: "BRL", label: "BRL" }, { valor: "USD", label: "USD" }, { valor: "BTC", label: "BTC" }]} />
            <Badge variant="brand">Valuation {din(cfg.valuation, true)}</Badge>
          </>
        } />

      <Abas<Aba> valor={aba} onChange={setAba} abas={[
        { valor: "dashboard", label: "Dashboard" }, { valor: "captable", label: "Cap Table" },
        { valor: "rodadas", label: "Rodadas", contador: dados?.rodadas.length || undefined },
        { valor: "vesting", label: "Vesting / ILP", contador: (dados?.planos ?? []).filter((p) => p.status === "ativo").length || undefined },
        { valor: "config", label: "Configurações" },
      ]} />

      {erro && <Alert tone="error" title="Não foi possível carregar a Cap Table.">{erro}</Alert>}
      {!dados ? <Skeleton className="h-80" /> : aba === "dashboard" ? (
        <>
          <Kpis colunas={5}>
            <Kpi rotulo="Valuation" valor={din(cfg.valuation, true)} apoio={moeda === "BRL" ? "Atualize em Configurações ou numa rodada" : `Cotação manual em Configurações`} />
            <Kpi rotulo="Cotas emitidas" valor={formatarCotas(total)} apoio={`${pct.size} titular(es) com cotas`} />
            <Kpi rotulo="Valor por cota" valor={porCota ? din(porCota) : "—"} apoio="Valuation ÷ cotas emitidas" />
            <Kpi rotulo="Totalmente diluído" valor={formatarCotas(diluido)} apoio={`+${formatarCotas(naoExercidas)} em vesting`} />
            <Kpi rotulo="Rodadas" valor={dados.rodadas.length} apoio={dados.rodadas.length ? `Última: ${dados.rodadas.at(-1)!.nome}` : "Nenhuma registrada"} />
          </Kpis>
          {total === 0 ? (
            <EmptyState icon={<Upload size={20} />} title="Cadastre o quadro societário"
              description="Importe uma planilha com os titulares e as cotas, ou crie os titulares e lance as cotas."
              action={{ label: "Importar planilha", onClick: () => setModal({ tipo: "importar" }) }} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
              <Painel titulo="Participação">
                <div className="flex h-4 rounded-full overflow-hidden mb-4" aria-hidden>
                  {titularesOrdenados.filter((t) => (pct.get(t.id) ?? 0) > 0).map((t, i) => (
                    <span key={t.id} title={`${t.nome} · ${formatarPct(pct.get(t.id)!)}`}
                      style={{ width: `${pct.get(t.id)}%`, backgroundColor: TIPOS_TITULAR[t.tipo].cor, opacity: 1 - (i % 4) * 0.15 }} />
                  ))}
                </div>
                <ul className="flex flex-col gap-2 text-[13px]">
                  {titularesOrdenados.filter((t) => (pct.get(t.id) ?? 0) > 0).map((t) => (
                    <li key={t.id} className="flex items-center gap-3">
                      <span className="size-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: TIPOS_TITULAR[t.tipo].cor }} />
                      <span className="text-rise-fg flex-1 truncate">{t.nome}</span>
                      <span className="text-rise-fg-3 hidden sm:inline">{TIPOS_TITULAR[t.tipo].rotulo}</span>
                      <span className="text-rise-fg font-data num w-20 text-right">{formatarPct(pct.get(t.id)!)}</span>
                      <span className="text-rise-fg-2 font-data num w-28 text-right">{din(cfg.valuation * pct.get(t.id)! / 100, true)}</span>
                    </li>
                  ))}
                </ul>
              </Painel>
              <Painel titulo="Por tipo de titular">
                <ul className="flex flex-col gap-2.5 text-[13px]">
                  {(Object.keys(TIPOS_TITULAR) as TipoTitular[]).map((tp) => {
                    const v = titularesOrdenados.filter((t) => t.tipo === tp).reduce((a, t) => a + (pct.get(t.id) ?? 0), 0);
                    if (!v) return null;
                    return (
                      <li key={tp} className="flex items-center gap-3">
                        <span className="w-32 text-rise-fg">{TIPOS_TITULAR[tp].rotulo}</span>
                        <span className="flex-1 h-2 rounded-full bg-rise-raised overflow-hidden"><span className="block h-full" style={{ width: `${v}%`, backgroundColor: TIPOS_TITULAR[tp].cor }} /></span>
                        <span className="w-16 text-right font-data num text-rise-fg-2">{formatarPct(v)}</span>
                      </li>
                    );
                  })}
                </ul>
                <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mt-5 mb-2">Últimos lançamentos</h3>
                <ul className="flex flex-col gap-1.5 text-[12.5px]">
                  {[...dados.movimentos].reverse().slice(0, 6).map((m) => (
                    <li key={m.id} className="flex gap-2">
                      <span className="text-rise-fg-3 w-20 flex-shrink-0">{dataBR(m.data)}</span>
                      <span className="text-rise-fg truncate flex-1">{nome.get(m.socio_id)} · {TIPOS_MOVIMENTO[m.tipo]}</span>
                      <span className={`font-data num ${m.cotas < 0 ? "text-neg" : "text-pos"}`}>{m.cotas > 0 ? "+" : ""}{formatarCotas(m.cotas)}</span>
                    </li>
                  ))}
                </ul>
              </Painel>
            </div>
          )}
        </>
      ) : aba === "captable" ? (
        <>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => setModal({ tipo: "titular", titular: null })}><UserPlus size={15} /> Novo titular</Button>
            <Button variant="secondary" disabled={!dados.titulares.length} onClick={() => setModal({ tipo: "lancar" })}><ArrowLeftRight size={15} /> Lançar / transferir</Button>
            <Button variant="secondary" onClick={() => setModal({ tipo: "importar" })}><Upload size={15} /> Importar planilha</Button>
          </div>
          {!dados.titulares.length ? <EmptyState icon={<UserPlus size={20} />} title="Nenhum titular" /> : (
            <Painel flush>
              <div className="overflow-x-auto">
                <table className="tabela min-w-[860px]">
                  <thead><tr><th>Titular</th><th>Tipo</th><th>Cotas</th><th>%</th><th>% diluído</th><th>Em vesting</th><th>Valor</th></tr></thead>
                  <tbody>
                    {titularesOrdenados.map((t) => {
                      const c = s.get(t.id) ?? 0, ov = outorgaPorTitular.get(t.id) ?? 0;
                      return (
                        <tr key={t.id} className={`cursor-pointer ${t.ativo ? "" : "opacity-50"}`} onClick={() => setModal({ tipo: "historico", titular: t })}>
                          <td className="font-sans text-rise-fg">{t.nome}{t.papel && <span className="block text-rise-fg-3 text-[11px]">{t.papel}</span>}</td>
                          <td className="font-sans"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: TIPOS_TITULAR[t.tipo].cor }} />{TIPOS_TITULAR[t.tipo].rotulo}</span></td>
                          <td>{formatarCotas(c)}</td>
                          <td>{c > 0 ? formatarPct(pct.get(t.id) ?? 0) : "—"}</td>
                          <td>{diluido > 0 && c + ov > 0 ? formatarPct(((c + ov) / diluido) * 100) : "—"}</td>
                          <td>{ov ? formatarCotas(ov) : "—"}</td>
                          <td>{c > 0 ? din(cfg.valuation * (pct.get(t.id) ?? 0) / 100) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot><tr className="font-semibold"><td className="font-sans">Total</td><td /><td>{formatarCotas(total)}</td><td>100%</td><td>{formatarCotas(diluido)}</td><td>{formatarCotas(naoExercidas)}</td><td>{din(cfg.valuation)}</td></tr></tfoot>
                </table>
              </div>
            </Painel>
          )}
        </>
      ) : aba === "rodadas" ? (
        <>
          <div><Button disabled={!total} onClick={() => setModal({ tipo: "rodada" })}><Plus size={15} /> Registrar rodada</Button></div>
          {!dados.rodadas.length ? <EmptyState icon={<Plus size={20} />} title="Nenhuma rodada" description="Registre uma rodada para ver o preço por cota e a diluição de cada sócio." /> : (
            <Painel flush>
              <div className="overflow-x-auto">
                <table className="tabela min-w-[860px]">
                  <thead><tr><th>Rodada</th><th>Data</th><th>Pre-money</th><th>Captado</th><th>Post-money</th><th>Preço/cota</th><th>Cotas novas</th><th>Diluição</th></tr></thead>
                  <tbody>
                    {dados.rodadas.map((r) => (
                      <tr key={r.id} title={r.observacao ?? undefined}>
                        <td className="font-sans text-rise-fg">{r.nome}
                          <span className="block text-rise-fg-3 text-[11px]">{dados.movimentos.filter((m) => m.rodada_id === r.id).map((m) => nome.get(m.socio_id)).join(", ")}</span>
                        </td>
                        <td>{dataBR(r.data)}</td>
                        <td>{din(r.pre_money, true)}</td>
                        <td>{din(r.valor_captado, true)}</td>
                        <td>{din(r.pre_money + r.valor_captado, true)}</td>
                        <td>{din(r.preco_cota)}</td>
                        <td>{formatarCotas(r.cotas_emitidas)}</td>
                        <td>{formatarPct((r.cotas_emitidas / (r.cotas_antes + r.cotas_emitidas)) * 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Painel>
          )}
        </>
      ) : aba === "vesting" ? (
        <>
          <div><Button disabled={!dados.titulares.length} onClick={() => setModal({ tipo: "plano", plano: null })}><Plus size={15} /> Novo plano</Button></div>
          {!dados.planos.length ? <EmptyState icon={<Plus size={20} />} title="Nenhum plano de vesting / ILP" /> : (
            <Painel flush>
              <div className="overflow-x-auto">
                <table className="tabela min-w-[980px]">
                  <thead><tr><th>Beneficiário</th><th>Plano</th><th>Outorgadas</th><th>Liberadas hoje</th><th>Exercidas</th><th>Fim do cliff</th><th>Fim</th><th>Situação</th><th /></tr></thead>
                  <tbody>
                    {dados.planos.map((p) => {
                      const v = vestido(p, hoje), mc = marcos(p), disp = Math.max(0, v - p.cotas_exercidas);
                      return (
                        <tr key={p.id}>
                          <td className="font-sans text-rise-fg">{nome.get(p.socio_id)}</td>
                          <td className="font-sans">{p.nome}<span className="block text-rise-fg-3 text-[11px]">{p.meses_total} meses · cliff {p.cliff_meses} · {FREQUENCIAS[p.frequencia].rotulo.toLowerCase()}</span></td>
                          <td>{formatarCotas(p.cotas_outorgadas)}</td>
                          <td>{formatarCotas(v)}<span className="block text-rise-fg-3 text-[11px] font-sans">{formatarPct((v / p.cotas_outorgadas) * 100)}</span></td>
                          <td>{formatarCotas(p.cotas_exercidas)}</td>
                          <td>{dataBR(mc.cliff)}</td>
                          <td>{dataBR(mc.fim)}</td>
                          <td><Badge size="sm" variant={p.status === "ativo" ? "info" : p.status === "concluido" ? "success" : "default"}>{p.status === "ativo" ? "Ativo" : p.status === "concluido" ? "Concluído" : "Cancelado"}</Badge></td>
                          <td className="whitespace-nowrap text-right">
                            {p.status === "ativo" && <Button size="sm" disabled={disp <= 0} onClick={() => setModal({ tipo: "exercer", plano: p })}>Exercer</Button>}{" "}
                            {p.status === "ativo" && <Button size="sm" variant="ghost" onClick={() => setModal({ tipo: "plano", plano: p })}>Editar</Button>}
                            {p.status === "ativo" && (
                              <Button size="sm" variant="ghost" onClick={async () => {
                                if (!window.confirm(`Cancelar o plano "${p.nome}"? As cotas já exercidas continuam com o titular.`)) return;
                                try { await cancelarPlano(p.id); await carregar(); toast.success("Plano cancelado"); }
                                catch (e) { toast.error(mensagemErroCT(e)); }
                              }}>Cancelar</Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Painel>
          )}
        </>
      ) : (
        <Configuracoes cfg={cfg} usuarioAtual={usuario.id} onSalvou={carregar} />
      )}

      {modal?.tipo === "titular" && <TitularModal titular={modal.titular} onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "lancar" && <LancamentoModal titulares={dados?.titulares ?? []} saldos={s} hoje={hoje} onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "rodada" && <RodadaModal titulares={dados?.titulares ?? []} saldos={s} hoje={hoje} onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "importar" && <ImportarModal onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "plano" && <PlanoModal plano={modal.plano} titulares={dados?.titulares ?? []} hoje={hoje} onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "exercer" && <ExercerModal plano={modal.plano} hoje={hoje} onSalvou={carregar} onFechar={() => setModal(null)} />}
      {modal?.tipo === "historico" && (
        <Modal isOpen onClose={() => setModal(null)} size="lg" title={modal.titular.nome}
          description={`${TIPOS_TITULAR[modal.titular.tipo].rotulo} · ${formatarCotas(s.get(modal.titular.id) ?? 0)} cotas`}
          footer={<Button onClick={() => setModal({ tipo: "titular", titular: modal.titular })}>Editar titular</Button>}>
          <ul className="flex flex-col divide-y divide-rise-line text-[13px]">
            {dados?.movimentos.filter((m) => m.socio_id === modal.titular.id).reverse().map((m) => (
              <li key={m.id} className="py-2 flex gap-3 flex-wrap">
                <span className="text-rise-fg-3 w-20">{dataBR(m.data)}</span>
                <span className="text-rise-fg flex-1">{TIPOS_MOVIMENTO[m.tipo]}{m.descricao && <span className="text-rise-fg-3"> · {m.descricao}</span>}</span>
                {m.valor !== null && <span className="text-rise-fg-2">{formatarMoeda(m.valor, "BRL")}</span>}
                <span className={`font-data num w-28 text-right ${m.cotas < 0 ? "text-neg" : "text-pos"}`}>{m.cotas > 0 ? "+" : ""}{formatarCotas(m.cotas)}</span>
                <span className="text-rise-fg-3 w-full sm:w-auto text-[11px]">por {m.autor?.nome ?? "—"}</span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </Pagina>
  );
}

function ExercerModal({ plano, hoje, onSalvou, onFechar }: { plano: PlanoVesting; hoje: string; onSalvou: () => Promise<void> | void; onFechar: () => void }) {
  const toast = useToast();
  const [data, setData] = useState(hoje);
  const disp = Math.max(0, vestido(plano, data) - plano.cotas_exercidas);
  const [cotas, setCotas] = useState(String(disp));
  const c = n(cotas);
  return (
    <Modal isOpen onClose={onFechar} title={`Exercer · ${plano.nome}`} description={`${formatarCotas(disp)} cotas liberadas e ainda não exercidas nessa data`}
      footer={<div className="flex justify-end gap-2 w-full">
        <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
        <Button disabled={!(c > 0 && c <= disp)} onClick={async () => {
          try { await exercer(plano.id, c, data); await onSalvou(); toast.success("Exercício registrado"); onFechar(); }
          catch (e) { toast.error(mensagemErroCT(e)); }
        }}>Exercer</Button>
      </div>}>
      <div className="grid grid-cols-2 gap-4">
        <Input label="Data" type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} />
        <Input label="Cotas" inputMode="decimal" value={cotas} onChange={(e) => setCotas(e.target.value)} />
      </div>
      <p className="text-rise-fg-3 text-[12px] mt-3">As cotas exercidas entram na Cap Table do beneficiário como "Exercício de vesting".</p>
    </Modal>
  );
}

function Configuracoes({ cfg, usuarioAtual, onSalvou }: { cfg: ConfigCT; usuarioAtual: string; onSalvou: () => Promise<void> | void }) {
  const toast = useToast();
  const [f, setF] = useState({ empresa: cfg.empresa, valuation: String(cfg.valuation), usd: String(cfg.cotacao_usd), btc: String(cfg.btc_usd) });
  const [acesso, setAcesso] = useState<{ usuario_id: string; usuario?: { nome: string } | null }[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDB[]>([]);
  const [novo, setNovo] = useState("");
  const recarregar = () => listarAcesso().then(setAcesso).catch(() => {});
  useEffect(() => { recarregar(); getUsuarios().then(setUsuarios).catch(() => {}); }, []);
  const dentro = new Set(acesso.map((a) => a.usuario_id));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Painel titulo="Empresa e valores" descricao="As cotações são manuais e servem só para exibir em USD e BTC.">
        <div className="flex flex-col gap-4">
          <Input label="Empresa" maxLength={120} value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value })} />
          <Input label="Valuation (R$)" inputMode="decimal" value={f.valuation} onChange={(e) => setF({ ...f, valuation: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="1 USD em R$" inputMode="decimal" value={f.usd} onChange={(e) => setF({ ...f, usd: e.target.value })} />
            <Input label="1 BTC em USD" inputMode="decimal" value={f.btc} onChange={(e) => setF({ ...f, btc: e.target.value })} />
          </div>
          <Button className="self-start" onClick={async () => {
            try { await salvarConfig({ empresa: f.empresa.trim(), valuation: n(f.valuation), cotacao_usd: n(f.usd), btc_usd: n(f.btc) }); await onSalvou(); toast.success("Configurações salvas"); }
            catch (e) { toast.error(mensagemErroCT(e)); }
          }}>Salvar</Button>
        </div>
      </Painel>
      <Painel titulo={<><ShieldCheck size={16} /> Quem tem acesso</>} descricao="Só admins podem ser autorizados. A lista nunca fica vazia.">
        <ul className="flex flex-col gap-2 mb-4">
          {acesso.map((a) => (
            <li key={a.usuario_id} className="flex items-center gap-2 text-[13px]">
              <span className="flex-1 text-rise-fg">{a.usuario?.nome ?? a.usuario_id}{a.usuario_id === usuarioAtual && <span className="text-rise-fg-3"> (você)</span>}</span>
              <Button size="sm" variant="ghost" aria-label="Remover acesso" disabled={acesso.length <= 1} onClick={async () => {
                if (!window.confirm(`Remover o acesso de ${a.usuario?.nome ?? "esta pessoa"} à Cap Table?`)) return;
                try { await removerAcesso(a.usuario_id); await recarregar(); toast.success("Acesso removido"); }
                catch (e) { toast.error(mensagemErroCT(e)); }
              }}><X size={14} /></Button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2 items-end">
          <Select aria-label="Pessoa" value={novo} onChange={(e) => setNovo(e.target.value)}
            options={[{ value: "", label: "Autorizar um admin…" }, ...usuarios.filter((u) => !dentro.has(u.id)).map((u) => ({ value: u.id, label: u.nome }))]} />
          <Button disabled={!novo} onClick={async () => {
            try { await autorizar(novo); setNovo(""); await recarregar(); toast.success("Acesso concedido"); }
            catch (e) { toast.error(mensagemErroCT(e)); }
          }}>Autorizar</Button>
        </div>
      </Painel>
    </div>
  );
}
