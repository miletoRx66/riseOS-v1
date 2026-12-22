import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { useSearchParams } from "react-router";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { BIVisaoGeral } from "../components/bi/BIVisaoGeral";
import { BIFinanceiro } from "../components/bi/BIFinanceiro";
import { BIComercial } from "../components/bi/BIComercial";
import { BIMarketing } from "../components/bi/BIMarketing";
import { BIProduto } from "../components/bi/BIProduto";
import { BIOperacao } from "../components/bi/BIOperacao";

/** BI específico de cada área (o bloco operacional aparece em todas). */
const BI_ESPECIFICO: Record<string, { componente: () => JSX.Element; descricao: string }> = {
  financeiro: { componente: BIFinanceiro, descricao: "AUM, captação líquida, rentabilidade e produtos" },
  comercial: { componente: BIComercial, descricao: "Pipeline de parceiros, CRM e funil de leads" },
  mkt: { componente: BIMarketing, descricao: "Geração de leads, conteúdo do Social e formulários" },
  produto: { componente: BIProduto, descricao: "Releases: entregas, prazo, atrasos e projetos" },
};

export default function BI() {
  const [params, setParams] = useSearchParams();
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const dep = params.get("dep") ?? "geral";
  const toast = useToast();
  const conteudoRef = useRef<HTMLDivElement>(null);
  const [baixando, setBaixando] = useState(false);

  useEffect(() => { getDepartamentos().then(setDepartamentos).catch(console.error); }, []);

  const abrir = (id: string) => {
    setParams(id === "geral" ? {} : { dep: id }, { replace: false });
    window.scrollTo({ top: 0 });
  };

  const atual = departamentos.find((d) => d.id === dep);
  const especifico = BI_ESPECIFICO[dep];
  const Especifico = especifico?.componente;
  const nomeBI = atual ? atual.nome.trim() : "Visão geral";
  const baixar = async () => {
    if (!conteudoRef.current || baixando) return;
    setBaixando(true);
    try {
      const { exportarBIEmPDF } = await import("../utils/exportarBI");
      const slug = nomeBI.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-");
      const hoje = new Date().toLocaleDateString("sv-SE");
      await exportarBIEmPDF(conteudoRef.current, `BI ${nomeBI}`, `BI-${slug}-${hoje}.pdf`);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível gerar o PDF do BI. Tente de novo.");
    } finally {
      setBaixando(false);
    }
  };

  const opcoes = [{ id: "geral", nome: "Visão geral", cor: "var(--rise-brand)" }, ...departamentos.map((d) => ({ id: d.id, nome: d.nome.trim(), cor: d.cor }))];

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[1760px] mx-auto" ref={conteudoRef}>
        <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
          <h1 className="font-medium text-rise-fg text-[24px] sm:text-[32px] leading-tight tracking-[-0.02em] mb-1">
            BI{atual ? ` · ${atual.nome.trim()}` : " integrado"}
          </h1>
          <p className="text-rise-fg-2 text-[14px]">
            {dep === "geral"
              ? "Visão da empresa: OKRs e execução por departamento. Escolha uma área para ver o BI dela."
              : especifico?.descricao ?? "Tarefas, prazos, OKRs e pedidos recebidos pelo departamento"}
          </p>
          </div>
          <button
            type="button"
            data-sem-pdf
            onClick={baixar}
            disabled={baixando}
            className="h-10 px-4 flex-shrink-0 rounded-[10px] border border-rise-line-2 bg-rise-surface text-rise-fg text-[14px] font-semibold flex items-center gap-2 hover:border-rise-line-3 disabled:opacity-60 transition-colors"
          >
            {baixando ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {baixando ? "Gerando PDF..." : "Baixar PDF"}
          </button>
        </div>

        {/* Seletor de departamento */}
        <nav data-sem-pdf aria-label="Departamento do BI" className="mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
          <div className="flex gap-2 w-max">
            {opcoes.map((o) => {
              const ativo = o.id === dep;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => abrir(o.id)}
                  aria-current={ativo ? "page" : undefined}
                  className={`h-9 px-3.5 rounded-full border text-[13px] font-medium whitespace-nowrap flex items-center gap-2 transition-colors ${
                    ativo ? "bg-inverse text-on-inverse border-transparent" : "bg-rise-surface text-rise-fg-2 border-rise-line-2 hover:text-rise-fg hover:border-rise-line-3"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: o.cor }} aria-hidden />
                  {o.nome}
                </button>
              );
            })}
          </div>
        </nav>

        {dep === "geral" ? (
          <BIVisaoGeral onAbrir={abrir} />
        ) : (
          <div className="space-y-10" key={dep}>
            {Especifico && <Especifico />}
            <BIOperacao departamentoId={dep} titulo={Especifico ? "Operação do departamento" : "Indicadores do departamento"} />
          </div>
        )}
      </div>
    </div>
  );
}
