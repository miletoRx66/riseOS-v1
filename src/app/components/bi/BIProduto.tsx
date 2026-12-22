import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CalendarClock, PackageCheck, Timer } from "lucide-react";
import { listarProjetos, listarReleases, type ProjetoDB, type ReleaseDB } from "../../../lib/services/releases";
import { STATUS_RELEASE } from "../../../lib/releases";
import { indicadoresReleases, trimestreDe } from "../../../lib/bi";
import { hojeISO } from "../../../lib/indicadoresTarefas";
import { Badge } from "../common/Badge";
import { CartaoKpi, Carregando, ErroBI, ListaBarras, PainelBI, SemDados, TooltipSimples, eixo, fmtNum, fmtPct, grade } from "./comum";

const dataCurta = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/** BI do Produto: releases (entregas, prazo, atrasos) e projetos. */
export function BIProduto() {
  const [d, setD] = useState<{ releases: ReleaseDB[]; projetos: ProjetoDB[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listarReleases("produto"), listarProjetos("produto")])
      .then(([releases, projetos]) => setD({ releases, projetos }))
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, []);

  if (erro) return <ErroBI msg={erro} />;
  if (!d) return <Carregando />;

  const hoje = hojeISO();
  const r = indicadoresReleases(d.releases, hoje);
  const ativas = d.releases.filter((x) => x.status !== "cancelada");

  // Entregas por trimestre (pela data real), separando no prazo e com atraso
  const entregues = ativas.filter((x) => x.status === "entregue" && x.entrega_real);
  const trimestres = [...new Set(entregues.map((x) => trimestreDe(x.entrega_real!)))].sort().slice(-6);
  const porTrimestre = trimestres.map((t) => {
    const doTri = entregues.filter((x) => trimestreDe(x.entrega_real!) === t);
    return {
      label: t.replace("-", " "),
      noPrazo: doTri.filter((x) => x.entrega_real! <= x.entrega_prevista).length,
      comAtraso: doTri.filter((x) => x.entrega_real! > x.entrega_prevista).length,
    };
  });

  const porProjeto = d.projetos
    .map((p) => {
      const doProj = ativas.filter((x) => x.projeto_id === p.id);
      return { p, entregues: doProj.filter((x) => x.status === "entregue").length, pendentes: doProj.filter((x) => x.status !== "entregue").length };
    })
    .filter((x) => x.entregues + x.pendentes > 0)
    .sort((a, b) => b.pendentes - a.pendentes || b.entregues - a.entregues);

  const proximas = ativas
    .filter((x) => x.status !== "entregue")
    .sort((a, b) => a.entrega_prevista.localeCompare(b.entrega_prevista))
    .slice(0, 8);
  const nomeProjeto = (id: string) => d.projetos.find((p) => p.id === id)?.nome ?? "—";

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CartaoKpi
          icone={<PackageCheck size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Releases entregues" valor={fmtNum(r.entregues)}
          apoio={`${r.pendentes} em aberto · ${r.total} no total (sem canceladas)`}
        />
        <CartaoKpi
          icone={<Timer size={20} className="text-info" />} cor="bg-info/10"
          rotulo="Entregues no prazo" valor={r.noPrazoPct === null ? "—" : fmtPct(r.noPrazoPct)}
          apoio={r.atrasoMedioDias === null ? "Sem datas de entrega" : `Atraso médio de ${r.atrasoMedioDias.toFixed(1)} dia${r.atrasoMedioDias === 1 ? "" : "s"}`}
        />
        <CartaoKpi
          icone={<AlertTriangle size={20} className={r.atrasadas ? "text-neg" : "text-rise-fg-3"} />} cor={r.atrasadas ? "bg-neg/10" : "bg-rise-raised"}
          rotulo="Releases atrasadas" valor={fmtNum(r.atrasadas)} valorCls={r.atrasadas ? "text-neg" : "text-rise-fg"}
          apoio={`${r.p0Pendentes} P0 em aberto`}
        />
        <CartaoKpi
          icone={<CalendarClock size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo="Previstas para 30 dias" valor={fmtNum(r.proximas30)}
          apoio="Releases em aberto com entrega até daqui a 30 dias"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="Entregas por trimestre" descricao="Pela data real de entrega · no prazo × com atraso" className="lg:col-span-2">
          {porTrimestre.length === 0 ? <SemDados texto="Nenhuma release entregue com data." /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={porTrimestre} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...grade} vertical={false} />
                <XAxis dataKey="label" {...eixo} />
                <YAxis allowDecimals={false} {...eixo} width={32} />
                <Tooltip content={<TooltipSimples />} cursor={{ fill: "var(--rise-raised)" }} />
                <Bar dataKey="noPrazo" name="No prazo" stackId="a" fill="var(--rise-pos)" maxBarSize={40} />
                <Bar dataKey="comAtraso" name="Com atraso" stackId="a" fill="var(--rise-warn)" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </PainelBI>

        <PainelBI titulo="Releases por projeto" descricao="Em aberto (entregues entre parênteses)">
          {porProjeto.length === 0 ? <SemDados texto="Nenhum projeto com releases." /> : (
            <ListaBarras itens={porProjeto.map((x) => ({
              chave: x.p.id, rotulo: x.p.nome, valor: x.pendentes, cor: x.p.cor,
              extra: <span className="text-rise-fg-3 font-normal"> ({x.entregues})</span>,
            }))} />
          )}
        </PainelBI>
      </div>

      <PainelBI titulo="Próximas entregas" descricao="Releases em aberto, por data prevista">
        {proximas.length === 0 ? <SemDados altura={80} texto="Nenhuma release em aberto." /> : (
          <div className="overflow-x-auto">
            <table className="tabela min-w-[640px]">
              <thead>
                <tr><th>Release</th><th>Projeto</th><th>Situação</th><th>Previsão</th></tr>
              </thead>
              <tbody>
                {proximas.map((x) => {
                  const atrasada = x.entrega_prevista < hoje;
                  return (
                    <tr key={x.id}>
                      <td className="font-sans text-rise-fg">
                        {x.versao ? <span className="text-rise-fg-3 mr-1.5">{x.versao}</span> : null}{x.nome}
                        {x.p0 && <span className="ml-2 text-neg text-[11px] font-semibold">P0</span>}
                      </td>
                      <td className="font-sans text-rise-fg-2">{nomeProjeto(x.projeto_id)}</td>
                      <td><Badge variant={STATUS_RELEASE[x.status].tom}>{STATUS_RELEASE[x.status].rotulo}</Badge></td>
                      <td className={atrasada ? "text-neg" : "text-rise-fg-2"}>
                        {dataCurta(x.entrega_prevista)}{atrasada && <span className="block font-sans text-[11px]">Atrasada</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PainelBI>
    </section>
  );
}
