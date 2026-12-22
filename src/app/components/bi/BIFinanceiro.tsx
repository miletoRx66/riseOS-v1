import { useEffect, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from "recharts";
import { AlertTriangle, ArrowLeftRight, DollarSign, Sparkles, TrendingUp } from "lucide-react";
import { getProdutos, getSnapshots, type FinProduto, type FinSnapshot } from "../../../lib/services/financeiro";
import { competenciaValida, rankingProdutos, rotuloCompetencia, serieAUM, type PontoAUM } from "../../../lib/bi";
import { CartaoKpi, Carregando, ErroBI, PainelBI, SeloVariacao, SemDados, eixo, fmtBRL, fmtPct, fmtVar, grade } from "./comum";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TooltipAUM({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p: PontoAUM = payload[0].payload;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px] min-w-[200px]">
      <p className="text-rise-fg font-semibold mb-2">{rotuloCompetencia(p.competencia, true)}</p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">AUM</span><span className="text-brand">{fmtBRL(p.aum)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Capital investido</span><span className="text-info">{fmtBRL(p.investido)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Rentabilidade acumulada</span><span className={p.rentabilidade >= 0 ? "text-pos" : "text-neg"}>{fmtBRL(p.rentabilidade)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Variação no mês</span><span className="text-rise-fg-2">{fmtVar(p.variacaoPct)}</span></p>
      <p className="text-rise-fg-3 mt-2">
        {p.produtos} produto{p.produtos !== 1 ? "s" : ""}
        {p.estimados > 0 && ` · ${p.estimados} sem lançamento (último valor)`}
      </p>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function TooltipCaptacao({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p: PontoAUM = payload[0].payload;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px] min-w-[180px]">
      <p className="text-rise-fg font-semibold mb-2">{rotuloCompetencia(p.competencia, true)}</p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Aportes</span><span className="text-pos">{fmtBRL(p.aportesMes ?? 0)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-rise-fg-3">Resgates</span><span className="text-neg">{fmtBRL(p.resgatesMes ?? 0)}</span></p>
      <p className="flex justify-between gap-4 mt-1 pt-1 border-t border-rise-line"><span className="text-rise-fg-2">Captação líquida</span><span className={(p.captacaoLiquida ?? 0) >= 0 ? "text-pos" : "text-neg"}>{fmtBRL(p.captacaoLiquida ?? 0)}</span></p>
    </div>
  );
}

/** BI do Financeiro: AUM, captação, rentabilidade e produtos. */
export function BIFinanceiro() {
  const [snapshots, setSnapshots] = useState<FinSnapshot[] | null>(null);
  const [produtos, setProdutos] = useState<FinProduto[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getSnapshots(), getProdutos()])
      .then(([s, p]) => { setSnapshots(s); setProdutos(p); })
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, []);

  if (erro) return <ErroBI msg={erro} />;
  if (!snapshots) return <Carregando />;

  const serie = serieAUM(snapshots);
  const ultimo = serie.at(-1);
  const primeiro = serie[0];
  const invalidos = snapshots.filter((s) => !competenciaValida(s.competencia)).length;
  const crescimentoPeriodo = ultimo && primeiro && serie.length > 1 && primeiro.aum !== 0
    ? ((ultimo.aum - primeiro.aum) / Math.abs(primeiro.aum)) * 100 : null;
  const captacaoPeriodo = serie.reduce((t, p) => t + (p.captacaoLiquida ?? 0), 0);
  const rentabPct = ultimo && ultimo.aum !== 0 ? (ultimo.rentabilidade / ultimo.aum) * 100 : 0;
  const serieFluxo = serie.filter((p) => p.captacaoLiquida !== null);

  const nomeProduto = (id: string) => produtos.find((p) => p.id === id)?.nome ?? id.slice(0, 8);
  const corProduto = (id: string) => produtos.find((p) => p.id === id)?.cor ?? "var(--rise-brand)";
  const ranking = ultimo ? rankingProdutos(snapshots, ultimo.competencia) : [];
  const top3 = ranking.slice(0, 3).reduce((t, r) => t + r.participacao, 0);

  return (
    <section className="space-y-6">
      {invalidos > 0 && (
        <div className="flex items-start gap-2 rounded-[10px] border border-warn/40 bg-warn/10 px-4 py-3 text-rise-fg-2 text-[13px]">
          <AlertTriangle size={15} className="text-warn flex-shrink-0 mt-0.5" />
          {invalidos} lançamento{invalidos > 1 ? "s" : ""} de AUM com competência fora do formato mês/ano {invalidos > 1 ? "foram ignorados" : "foi ignorado"}. Corrija no Financeiro.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CartaoKpi
          icone={<DollarSign size={20} className="text-brand" />} cor="bg-brand/10"
          rotulo={`AUM consolidado${ultimo ? ` · ${rotuloCompetencia(ultimo.competencia, true)}` : ""}`}
          valor={fmtBRL(ultimo?.aum ?? 0)}
          selo={<SeloVariacao v={ultimo?.variacaoPct ?? null} />}
          apoio={ultimo ? `${ultimo.produtos} produto${ultimo.produtos !== 1 ? "s" : ""} com lançamento` : "Sem lançamentos de AUM"}
        />
        <CartaoKpi
          icone={<ArrowLeftRight size={20} className="text-info" />} cor="bg-info/10"
          rotulo="Captação líquida no mês"
          valor={ultimo?.captacaoLiquida != null ? fmtBRL(ultimo.captacaoLiquida) : "—"}
          valorCls={(ultimo?.captacaoLiquida ?? 0) >= 0 ? "text-pos" : "text-neg"}
          apoio={ultimo?.captacaoLiquida != null
            ? `Aportes ${fmtBRL(ultimo.aportesMes ?? 0)} · resgates ${fmtBRL(ultimo.resgatesMes ?? 0)}`
            : "Precisa de dois meses lançados"}
        />
        <CartaoKpi
          icone={<Sparkles size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Rentabilidade acumulada"
          valor={fmtBRL(ultimo?.rentabilidade ?? 0)}
          valorCls={(ultimo?.rentabilidade ?? 0) >= 0 ? "text-pos" : "text-neg"}
          apoio={`${fmtPct(rentabPct)} do AUM · AUM − capital investido`}
        />
        <CartaoKpi
          icone={<TrendingUp size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo={primeiro && serie.length > 1 ? `Crescimento desde ${rotuloCompetencia(primeiro.competencia)}` : "Crescimento no período"}
          valor={fmtVar(crescimentoPeriodo)}
          valorCls={(crescimentoPeriodo ?? 0) >= 0 ? "text-pos" : "text-neg"}
          apoio={serie.length > 1 ? `Captação líquida no período: ${fmtBRL(captacaoPeriodo)}` : "Precisa de dois meses lançados"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI
          titulo="Evolução do AUM" className="lg:col-span-2"
          descricao="AUM e capital investido por mês · a distância entre as linhas é a rentabilidade"
          acao={<span className="text-brand text-[12px] font-semibold bg-brand/10 px-2.5 py-1 rounded-full whitespace-nowrap">{serie.length} {serie.length === 1 ? "mês" : "meses"}</span>}
        >
          {serie.length >= 2 ? (
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={serie} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradAUM" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--rise-brand)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--rise-brand)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...grade} />
                <XAxis dataKey="label" {...eixo} />
                <YAxis tickFormatter={(v) => fmtBRL(v)} {...eixo} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} width={80} />
                <Tooltip content={<TooltipAUM />} />
                <Area type="monotone" dataKey="aum" name="AUM" stroke="var(--rise-brand)" strokeWidth={2} fill="url(#gradAUM)" dot={{ fill: "var(--rise-brand)", r: 3 }} />
                <Line type="monotone" dataKey="investido" name="Capital investido" stroke="var(--rise-info)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : <SemDados altura={240} texto="Lance o AUM de pelo menos dois meses no Financeiro para ver a evolução." />}
        </PainelBI>

        <PainelBI
          titulo="AUM por produto"
          descricao={ultimo ? `${rotuloCompetencia(ultimo.competencia, true)} · top 3 concentram ${fmtPct(top3)}` : "Sem dados"}
        >
          {ranking.length === 0 ? <SemDados texto="Nenhum dado disponível." /> : (
            <div className="space-y-4">
              {ranking.slice(0, 6).map((p, i) => (
                <div key={p.produto_id}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-rise-fg-3 text-[11px] w-4 flex-shrink-0">{i + 1}.</span>
                      <span className="text-rise-fg text-[13px] font-medium truncate" title={nomeProduto(p.produto_id)}>{nomeProduto(p.produto_id)}</span>
                    </div>
                    <div className="text-right flex-shrink-0 whitespace-nowrap">
                      <span className="text-rise-fg text-[12px] font-semibold">{fmtBRL(p.aum)}</span>
                      <span className="text-rise-fg-3 text-[10px] ml-1.5">{fmtPct(p.participacao)}</span>
                      {p.variacaoPct !== null && (
                        <span className={`text-[10px] ml-1.5 ${p.variacaoPct >= 0 ? "text-pos" : "text-neg"}`}>{fmtVar(p.variacaoPct)}</span>
                      )}
                    </div>
                  </div>
                  <div className="w-full bg-rise-raised rounded-full h-1.5">
                    <div className="h-1.5 rounded-full" style={{ width: `${Math.max(0, Math.min(100, p.participacao))}%`, backgroundColor: corProduto(p.produto_id) }} />
                  </div>
                </div>
              ))}
              {ranking.length > 6 && <p className="text-rise-fg-3 text-[11px]">+ {ranking.length - 6} produto{ranking.length - 6 > 1 ? "s" : ""}</p>}
            </div>
          )}
        </PainelBI>
      </div>

      <PainelBI titulo="Captação líquida mensal" descricao="Aportes − resgates de cada mês (diferença dos acumulados lançados no Financeiro)">
        {serieFluxo.length === 0 ? <SemDados texto="Precisa de pelo menos dois meses lançados." /> : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={serieFluxo} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...grade} vertical={false} />
              <XAxis dataKey="label" {...eixo} />
              <YAxis tickFormatter={(v) => fmtBRL(v)} {...eixo} tick={{ fill: "var(--rise-fg-3)", fontSize: 10 }} width={80} />
              <ReferenceLine y={0} stroke="var(--rise-line-3)" />
              <Tooltip content={<TooltipCaptacao />} cursor={{ fill: "var(--rise-raised)" }} />
              <Bar dataKey="captacaoLiquida" name="Captação líquida" radius={[4, 4, 4, 4]} maxBarSize={40}>
                {serieFluxo.map((p) => <Cell key={p.competencia} fill={(p.captacaoLiquida ?? 0) >= 0 ? "var(--rise-pos)" : "var(--rise-neg)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </PainelBI>
    </section>
  );
}
