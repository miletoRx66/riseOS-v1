import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Briefcase, DollarSign, Handshake, UserCheck } from "lucide-react";
import { getParceiros, PIPELINE_STATUS, TRILHA_CONFIG, type PipelineParceiro, type PipelineStatus, type Trilha } from "../../../lib/services/pipeline";
import { getClientes, getOperacoes, type CRMCliente, type CRMOperacao } from "../../../lib/services/crm";
import { listarLeads, type LeadDB } from "../../../lib/services/leads";
import { ETAPAS } from "../../../lib/leads";
import { contarPor } from "../../../lib/bi";
import { CartaoKpi, Carregando, ErroBI, ListaBarras, PainelBI, SemDados, TooltipSimples, eixo, fmtBRL, fmtPct, grade } from "./comum";

const ORDEM_FUNIL: PipelineStatus[] = ["conversa", "em_avanco", "em_listagem", "em_producao", "lancado", "distribuicao_consolidada"];
const STATUS_CLIENTE: Record<string, { rotulo: string; cor: string }> = {
  prospecto: { rotulo: "Prospecto", cor: "var(--rise-fg-3)" },
  qualificado: { rotulo: "Qualificado", cor: "var(--rise-info)" },
  ativo: { rotulo: "Ativo", cor: "var(--rise-pos)" },
  inativo: { rotulo: "Inativo", cor: "var(--rise-fg-4)" },
};

/** BI do Comercial: pipeline de parceiros, CRM e funil de leads. */
export function BIComercial() {
  const [d, setD] = useState<{ parceiros: PipelineParceiro[]; clientes: CRMCliente[]; ops: CRMOperacao[]; leads: LeadDB[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getParceiros(), getClientes(), getOperacoes(), listarLeads().catch(() => [] as LeadDB[])])
      .then(([parceiros, clientes, ops, leads]) => setD({ parceiros, clientes, ops, leads }))
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, []);

  if (erro) return <ErroBI msg={erro} />;
  if (!d) return <Carregando />;

  const vivos = d.parceiros.filter((p) => p.status !== "perdido");
  const emAndamento = vivos.filter((p) => p.status !== "on_hold");
  const fechados = vivos.filter((p) => p.status === "lancado" || p.status === "distribuicao_consolidada");
  const forecast = vivos.reduce((t, p) => t + (Number(p.forecast_anual) || 0), 0);
  const aumPipeline = vivos.reduce((t, p) => t + (Number(p.aum) || 0), 0);
  const perdidos = d.parceiros.length - vivos.length;
  const taxaPerda = d.parceiros.length ? (perdidos / d.parceiros.length) * 100 : 0;

  const funil = ORDEM_FUNIL.map((s) => ({
    status: s, label: PIPELINE_STATUS[s].label, cor: PIPELINE_STATUS[s].color,
    total: d.parceiros.filter((p) => p.status === s).length,
  }));
  const trilhas = (Object.keys(TRILHA_CONFIG) as Trilha[]).map((t) => {
    const daTrilha = vivos.filter((p) => p.trilha === t);
    return { t, rotulo: TRILHA_CONFIG[t].label, cor: TRILHA_CONFIG[t].color, total: daTrilha.length,
      forecast: daTrilha.reduce((s, p) => s + (Number(p.forecast_anual) || 0), 0) };
  });

  const leadsConvertidos = d.leads.filter((l) => l.etapa === "convertido").length;
  const conversao = d.leads.length ? (leadsConvertidos / d.leads.length) * 100 : null;
  const estruturado = d.ops.reduce((t, o) => t + (Number(o.valor_estruturado) || 0), 0);
  const distribuido = d.ops.reduce((t, o) => t + (Number(o.valor_distribuido) || 0), 0);

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CartaoKpi
          icone={<Handshake size={20} className="text-brand" />} cor="bg-brand/10"
          rotulo="Parceiros em andamento" valor={String(emAndamento.length)}
          apoio={`${vivos.length} no pipeline · ${d.parceiros.filter((p) => p.status === "on_hold").length} em on hold`}
        />
        <CartaoKpi
          icone={<DollarSign size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Forecast anual do pipeline" valor={fmtBRL(forecast)} valorCls="text-pos"
          apoio={`AuM potencial dos parceiros: ${fmtBRL(aumPipeline)} (sem perdidos)`}
        />
        <CartaoKpi
          icone={<Briefcase size={20} className="text-info" />} cor="bg-info/10"
          rotulo="Lançados / distribuição" valor={String(fechados.length)}
          apoio={`${perdidos} perdido${perdidos === 1 ? "" : "s"} · ${fmtPct(taxaPerda)} do total`}
        />
        <CartaoKpi
          icone={<UserCheck size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo="Conversão de leads" valor={conversao === null ? "—" : fmtPct(conversao)}
          apoio={d.leads.length ? `${leadsConvertidos} de ${d.leads.length} leads convertidos` : "Nenhum lead visível para você"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="Funil do pipeline de parceiros" descricao="Parceiros por estágio (sem on hold e perdidos)" className="lg:col-span-2">
          {funil.every((f) => f.total === 0) ? <SemDados texto="Nenhum parceiro no pipeline." /> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={funil} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                <CartesianGrid {...grade} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...eixo} />
                <YAxis type="category" dataKey="label" {...eixo} width={150} />
                <Tooltip content={<TooltipSimples />} cursor={{ fill: "var(--rise-raised)" }} />
                <Bar dataKey="total" name="Parceiros" radius={[0, 4, 4, 0]} maxBarSize={20}>
                  {funil.map((f) => <Cell key={f.status} fill={f.cor} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </PainelBI>

        <PainelBI titulo="Pipeline por trilha" descricao="Parceiros e forecast anual (sem perdidos)">
          <ListaBarras
            formatar={fmtBRL}
            itens={trilhas.map((t) => ({
              chave: t.t, rotulo: `${t.rotulo} · ${t.total}`, valor: t.forecast, cor: t.cor,
            }))}
          />
        </PainelBI>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="CRM · clientes por status" descricao={`${d.clientes.length} cliente${d.clientes.length === 1 ? "" : "s"} no CRM`}>
          {d.clientes.length === 0 ? <SemDados texto="Nenhum cliente no CRM." /> : (
            <ListaBarras itens={contarPor(d.clientes, (c) => c.status, Object.keys(STATUS_CLIENTE)).map((x) => ({
              chave: x.chave, rotulo: STATUS_CLIENTE[x.chave]?.rotulo ?? x.chave, valor: x.total, cor: STATUS_CLIENTE[x.chave]?.cor,
            }))} />
          )}
        </PainelBI>

        <PainelBI titulo="Operações" descricao={`${d.ops.length} operaç${d.ops.length === 1 ? "ão" : "ões"} no CRM`}>
          {d.ops.length === 0 ? <SemDados texto="Nenhuma operação cadastrada." /> : (
            <div className="space-y-4">
              <ListaBarras formatar={fmtBRL} itens={[
                { chave: "e", rotulo: "Valor estruturado", valor: estruturado, cor: "var(--rise-info)" },
                { chave: "d", rotulo: "Valor distribuído", valor: distribuido, cor: "var(--rise-pos)" },
              ]} />
              <p className="text-rise-fg-3 text-[12px]">
                Distribuído {estruturado > 0 ? fmtPct((distribuido / estruturado) * 100) : "—"} do estruturado
              </p>
            </div>
          )}
        </PainelBI>

        <PainelBI titulo="Funil de leads" descricao="Leads por etapa">
          {d.leads.length === 0 ? <SemDados texto="Nenhum lead visível para você." /> : (
            <ListaBarras itens={ETAPAS.map((e) => ({
              chave: e.valor, rotulo: e.rotulo, valor: d.leads.filter((l) => l.etapa === e.valor).length, cor: e.cor,
            }))} />
          )}
        </PainelBI>
      </div>
    </section>
  );
}
