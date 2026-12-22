import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarClock, FileText, Megaphone, UserPlus } from "lucide-react";
import { listarLeads, listarOrigens, type LeadDB, type OrigemLead } from "../../../lib/services/leads";
import { listarConteudos, listarOpcoes, type ConteudoDB, type OpcaoSocial } from "../../../lib/services/social";
import { listarFormularios, type FormularioDB } from "../../../lib/services/formularios";
import { STATUS_SOCIAL } from "../../../lib/social";
import { rotuloCompetencia, ultimosMeses } from "../../../lib/bi";
import { hojeISO } from "../../../lib/indicadoresTarefas";
import { CartaoKpi, Carregando, ErroBI, ListaBarras, PainelBI, SemDados, TooltipSimples, eixo, fmtNum, fmtPct, grade } from "./comum";

/** BI do Marketing: geração de leads, conteúdo do Social e formulários. */
export function BIMarketing() {
  const [d, setD] = useState<{ leads: LeadDB[]; origens: OrigemLead[]; conteudos: ConteudoDB[]; opcoes: OpcaoSocial[]; forms: FormularioDB[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      listarLeads().catch(() => [] as LeadDB[]),
      listarOrigens().catch(() => [] as OrigemLead[]),
      listarConteudos(),
      listarOpcoes(),
      listarFormularios(),
    ])
      .then(([leads, origens, conteudos, opcoes, forms]) => setD({ leads, origens, conteudos, opcoes, forms }))
      .catch((e) => setErro(e?.message ?? "erro desconhecido"));
  }, []);

  if (erro) return <ErroBI msg={erro} />;
  if (!d) return <Carregando />;

  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const ha30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const leads30 = d.leads.filter((l) => l.criado_em >= ha30).length;
  const convertidos = d.leads.filter((l) => l.etapa === "convertido").length;
  const conversao = d.leads.length ? (convertidos / d.leads.length) * 100 : null;

  const meses = ultimosMeses(hoje, 6);
  const leadsPorMes = meses.map((m) => ({ label: rotuloCompetencia(m), leads: d.leads.filter((l) => l.criado_em.slice(0, 7) === m).length }));
  const porOrigem = d.origens
    .map((o) => ({ chave: o.id, rotulo: o.nome, valor: d.leads.filter((l) => l.origem_id === o.id).length }))
    .sort((a, b) => b.valor - a.valor);

  const publicadosMes = d.conteudos.filter((c) => c.status === "publicado" && c.data.slice(0, 7) === mesAtual).length;
  const agendados = d.conteudos.filter((c) => c.status !== "publicado" && c.data >= hoje).length;
  const canais = d.opcoes.filter((o) => o.tipo === "canal");
  const porCanal = canais
    .map((c) => ({ chave: c.id, rotulo: c.rotulo, valor: d.conteudos.filter((x) => x.canais.includes(c.id)).length, cor: c.cor }))
    .filter((x) => x.valor > 0)
    .sort((a, b) => b.valor - a.valor);

  const formsMkt = d.forms.filter((f) => f.departamento_id === "mkt");
  const respostas = formsMkt.reduce((t, f) => t + (f.total_respostas ?? 0), 0);

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CartaoKpi
          icone={<UserPlus size={20} className="text-brand" />} cor="bg-brand/10"
          rotulo="Leads nos últimos 30 dias" valor={fmtNum(leads30)}
          apoio={d.leads.length ? `${d.leads.length} leads no total` : "Nenhum lead visível para você"}
        />
        <CartaoKpi
          icone={<UserPlus size={20} className="text-pos" />} cor="bg-pos/10"
          rotulo="Conversão de leads" valor={conversao === null ? "—" : fmtPct(conversao)}
          apoio={`${convertidos} convertido${convertidos === 1 ? "" : "s"}`}
        />
        <CartaoKpi
          icone={<Megaphone size={20} className="text-s4" />} cor="bg-s4/10"
          rotulo="Conteúdos publicados no mês" valor={fmtNum(publicadosMes)}
          apoio={`${d.conteudos.length} conteúdos no calendário`}
        />
        <CartaoKpi
          icone={<CalendarClock size={20} className="text-info" />} cor="bg-info/10"
          rotulo="Conteúdos a publicar" valor={fmtNum(agendados)}
          apoio="Com data de hoje em diante"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="Leads por mês" descricao="Entradas nos últimos 6 meses" className="lg:col-span-2">
          {d.leads.length === 0 ? <SemDados texto="Nenhum lead visível para você." /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={leadsPorMes} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...grade} vertical={false} />
                <XAxis dataKey="label" {...eixo} />
                <YAxis allowDecimals={false} {...eixo} width={32} />
                <Tooltip content={<TooltipSimples />} cursor={{ fill: "var(--rise-raised)" }} />
                <Bar dataKey="leads" name="Leads" fill="var(--rise-brand)" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </PainelBI>

        <PainelBI titulo="Leads por origem" descricao="De onde vêm os leads">
          {porOrigem.length === 0 || d.leads.length === 0 ? <SemDados texto="Sem leads por origem." /> : <ListaBarras itens={porOrigem} />}
        </PainelBI>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PainelBI titulo="Conteúdos por etapa" descricao="Pipeline de produção do Social">
          {d.conteudos.length === 0 ? <SemDados texto="Nenhum conteúdo no calendário ainda." /> : (
            <ListaBarras itens={STATUS_SOCIAL.map((s) => ({
              chave: s.valor, rotulo: s.rotulo, valor: d.conteudos.filter((c) => c.status === s.valor).length, cor: s.cor,
            }))} />
          )}
        </PainelBI>

        <PainelBI titulo="Conteúdos por canal" descricao="Onde a marca está publicando">
          {porCanal.length === 0 ? <SemDados texto="Nenhum conteúdo com canal definido." /> : <ListaBarras itens={porCanal} />}
        </PainelBI>

        <PainelBI titulo="Formulários do Marketing" descricao={`${formsMkt.length} formulário${formsMkt.length === 1 ? "" : "s"} · ${respostas} resposta${respostas === 1 ? "" : "s"}`}>
          {formsMkt.length === 0 ? <SemDados texto="Nenhum formulário do Marketing." /> : (
            <ListaBarras itens={formsMkt.map((f) => ({
              chave: f.id, rotulo: f.titulo, valor: f.total_respostas ?? 0, cor: "var(--rise-info)",
              extra: <FileText size={11} className="inline ml-1 text-rise-fg-3" />,
            }))} />
          )}
        </PainelBI>
      </div>
    </section>
  );
}
