import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, Clock, Inbox, LifeBuoy, Target } from "lucide-react";
import { getTarefas, type TarefaDB } from "../../../lib/services/tarefas";
import { getOkrs, type OkrDB } from "../../../lib/services/okrs";
import { listarSolicitacoesDoDepartamento, type SolicitacaoDB } from "../../../lib/services/solicitacoes";
import { getTickets, type TicketDB } from "../../../lib/services/tickets";
import { indicadoresSolicitacoes, indicadoresTarefas, rotuloCompetencia, ultimosMeses } from "../../../lib/bi";
import { hojeISO } from "../../../lib/indicadoresTarefas";
import { CartaoKpi, Carregando, ErroBI, PainelBI, SemDados, TooltipSimples, eixo, fmtPct, grade } from "./comum";

/** Bloco operacional de um departamento: tarefas, OKRs, solicitações recebidas e tickets. */
export function BIOperacao({ departamentoId, titulo = "Operação do departamento" }: { departamentoId: string; titulo?: string }) {
  const [dados, setDados] = useState<{ tarefas: TarefaDB[]; okrs: OkrDB[]; sols: SolicitacaoDB[]; tickets: TicketDB[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setDados(null);
    Promise.all([
      getTarefas({ departamento_id: departamentoId }),
      getOkrs(departamentoId),
      listarSolicitacoesDoDepartamento(departamentoId),
      getTickets({ departamento_id: departamentoId }),
    ])
      .then(([tarefas, okrs, sols, tickets]) => { setDados({ tarefas, okrs, sols, tickets }); setErro(null); })
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, [departamentoId]);

  if (erro) return <ErroBI msg={erro} />;
  if (!dados) return <Carregando />;

  const hoje = hojeISO();
  const t = indicadoresTarefas(dados.tarefas, hoje);
  const s = indicadoresSolicitacoes(dados.sols, hoje);
  const okrMedio = dados.okrs.length ? dados.okrs.reduce((a, o) => a + (o.progresso ?? 0), 0) / dados.okrs.length : null;
  const ticketsAbertos = dados.tickets.filter((x) => !["resolvido", "fechado"].includes(x.status)).length;

  const meses = ultimosMeses(hoje, 6);
  const porMes = meses.map((m) => ({
    label: rotuloCompetencia(m),
    concluidas: dados.tarefas.filter((x) => x.status === "concluido" && (x.concluido_em ?? "").slice(0, 7) === m).length,
    criadas: dados.tarefas.filter((x) => (x.criado_em ?? "").slice(0, 7) === m).length,
  }));

  return (
    <section className="space-y-6">
      <h2 className="text-rise-fg text-[18px] font-semibold">{titulo}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CartaoKpi
          icone={<CheckCircle2 size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Tarefas concluídas" valor={fmtPct(t.conclusaoPct)}
          apoio={`${t.concluidas} de ${t.total} · ${t.abertas} em aberto`}
        />
        <CartaoKpi
          icone={<AlertTriangle size={20} className={t.atrasadas ? "text-neg" : "text-rise-fg-3"} />} cor={t.atrasadas ? "bg-neg/10" : "bg-rise-raised"}
          rotulo="Tarefas atrasadas" valor={String(t.atrasadas)} valorCls={t.atrasadas ? "text-neg" : "text-rise-fg"}
          apoio={`${t.vencem7dias} vence${t.vencem7dias === 1 ? "" : "m"} nos próximos 7 dias`}
        />
        <CartaoKpi
          icone={<Clock size={20} className="text-info" />} cor="bg-info/10"
          rotulo="Entregues no prazo" valor={t.noPrazoPct === null ? "—" : fmtPct(t.noPrazoPct)}
          apoio="Entre as tarefas concluídas que tinham prazo"
        />
        <CartaoKpi
          icone={<Target size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo="Progresso dos OKRs" valor={okrMedio === null ? "—" : fmtPct(okrMedio)}
          apoio={`${dados.okrs.length} OKR${dados.okrs.length === 1 ? "" : "s"} do departamento`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="Tarefas por mês" descricao="Criadas e concluídas nos últimos 6 meses" className="lg:col-span-2">
          {t.total === 0 ? <SemDados texto="Nenhuma tarefa neste departamento." /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={porMes} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...grade} vertical={false} />
                <XAxis dataKey="label" {...eixo} />
                <YAxis allowDecimals={false} {...eixo} width={32} />
                <Tooltip content={<TooltipSimples />} cursor={{ fill: "var(--rise-raised)" }} />
                <Bar dataKey="criadas" name="Criadas" fill="var(--rise-info)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="concluidas" name="Concluídas" fill="var(--rise-pos)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </PainelBI>

        <PainelBI titulo="Pedidos ao departamento" descricao="Solicitações recebidas e tickets">
          <div className="space-y-4">
            <Linha icone={<Inbox size={15} />} rotulo="Solicitações em aberto" valor={s.abertas} alerta={s.atrasadas ? `${s.atrasadas} atrasada${s.atrasadas > 1 ? "s" : ""}` : undefined} />
            <Linha icone={<CheckCircle2 size={15} />} rotulo="Solicitações concluídas" valor={s.concluidas} />
            <Linha icone={<Clock size={15} />} rotulo="Tempo típico até concluir" valor={s.medianaDias === null ? "—" : `${s.medianaDias.toFixed(0)} dia${s.medianaDias === 1 ? "" : "s"}`} />
            <Linha icone={<LifeBuoy size={15} />} rotulo="Tickets em aberto" valor={ticketsAbertos} apoio={`${dados.tickets.length} no total`} />
          </div>
        </PainelBI>
      </div>

      {dados.okrs.length > 0 && (
        <PainelBI titulo="OKRs do departamento" descricao="Progresso de cada objetivo">
          <div className="space-y-3">
            {dados.okrs.map((o) => (
              <div key={o.id}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-rise-fg text-[13px] truncate">{o.titulo}</span>
                  <span className="text-rise-fg-2 text-[12px] font-semibold">{fmtPct(o.progresso ?? 0)}</span>
                </div>
                <div className="w-full bg-rise-raised rounded-full h-1.5">
                  <div className="h-1.5 rounded-full bg-s4" style={{ width: `${Math.min(100, o.progresso ?? 0)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </PainelBI>
      )}
    </section>
  );
}

function Linha({ icone, rotulo, valor, alerta, apoio }: { icone: React.ReactNode; rotulo: string; valor: string | number; alerta?: string; apoio?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-rise-fg-2 text-[13px] min-w-0"><span className="text-rise-fg-3 flex-shrink-0">{icone}</span><span className="truncate">{rotulo}</span></span>
      <span className="text-right flex-shrink-0 whitespace-nowrap">
        <span className="text-rise-fg text-[15px] font-semibold">{valor}</span>
        {alerta && <span className="block text-neg text-[11px]">{alerta}</span>}
        {apoio && <span className="block text-rise-fg-3 text-[11px]">{apoio}</span>}
      </span>
    </div>
  );
}
