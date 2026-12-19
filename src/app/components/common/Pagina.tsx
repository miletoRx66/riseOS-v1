import { ReactNode } from "react";

// Rise Design System — estrutura de página
// Pagina > CabecalhoPagina + Painel / Kpis / Segmentado / Abas

export function Pagina({ children, className = "", estreita = false }: { children: ReactNode; className?: string; estreita?: boolean }) {
  return (
    <div
      className={`w-full ${estreita ? "max-w-[1100px]" : "max-w-[1760px]"} mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16 flex flex-col gap-5 sm:gap-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function CabecalhoPagina({
  titulo, descricao, acoes, extra,
}: { titulo: ReactNode; descricao?: ReactNode; acoes?: ReactNode; extra?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 flex-wrap pt-2">
      <div className="flex-1 min-w-[240px] flex flex-col gap-1">
        <h1 className="m-0 text-rise-fg font-medium text-[24px] leading-[30px] sm:text-[32px] sm:leading-[38px] tracking-[-0.02em] flex items-center gap-2.5 flex-wrap">
          {titulo}
          {extra}
        </h1>
        {descricao && <p className="m-0 text-rise-fg-2 text-[14px] leading-5">{descricao}</p>}
      </div>
      {acoes && <div className="flex gap-2 flex-wrap max-sm:w-full max-sm:[&>*]:flex-1">{acoes}</div>}
    </header>
  );
}

export function Painel({
  titulo, descricao, acoes, children, flush = false, className = "", as: Tag = "section",
}: {
  titulo?: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
  children?: ReactNode;
  flush?: boolean;
  className?: string;
  as?: "section" | "div";
}) {
  const temTopo = titulo || descricao || acoes;
  return (
    <Tag
      className={`bg-rise-surface border border-rise-line-2 rounded-[14px] min-w-0 ${flush ? "overflow-hidden" : "p-5 sm:p-6"} ${className}`}
    >
      {temTopo && (
        <div className={`flex items-start gap-3 flex-wrap ${flush ? "px-5 sm:px-6 pt-5 pb-4" : "mb-4"}`}>
          <div className="flex-1 min-w-[180px] flex flex-col gap-1">
            {titulo && <h2 className="m-0 text-rise-fg font-semibold text-[16px] leading-[22px] flex items-center gap-2">{titulo}</h2>}
            {descricao && <p className="m-0 text-rise-fg-3 text-[12px] leading-[17px]">{descricao}</p>}
          </div>
          {acoes && <div className="flex items-center gap-2 flex-wrap">{acoes}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

/** Faixa de indicadores (KPIs) num único bloco com divisórias. */
export function Kpis({ children, colunas = 4 }: { children: ReactNode; colunas?: 2 | 3 | 4 | 5 }) {
  const cols = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[colunas];
  return (
    <div className={`grid grid-cols-2 ${cols} bg-rise-surface border border-rise-line-2 rounded-[14px] overflow-hidden`}>
      {children}
    </div>
  );
}

export function Kpi({
  rotulo, valor, apoio, icone, tom, carregando = false,
}: {
  rotulo: ReactNode;
  valor: ReactNode;
  apoio?: ReactNode;
  icone?: ReactNode;
  tom?: "pos" | "neg" | "warn" | "brand";
  carregando?: boolean;
}) {
  const corValor = { pos: "text-pos", neg: "text-neg", warn: "text-warn", brand: "text-brand" }[tom ?? "pos"];
  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5 flex flex-col gap-2 min-w-0 shadow-[-1px_0_0_0_var(--rise-line),0_-1px_0_0_var(--rise-line)]">
      <div className="flex items-center justify-between gap-2 text-rise-fg-2 text-[13px] leading-4 font-medium">
        <span className="truncate">{rotulo}</span>
        {icone && <span className="text-rise-fg-3 flex-shrink-0">{icone}</span>}
      </div>
      <div
        className={`font-data num font-semibold text-[24px] leading-[28px] sm:text-[30px] sm:leading-[34px] tracking-[-0.02em] whitespace-nowrap overflow-hidden text-ellipsis ${tom ? corValor : "text-rise-fg"}`}
      >
        {carregando ? <span className="inline-block h-7 w-14 rounded-[6px] bg-rise-raised animate-pulse align-middle" /> : valor}
      </div>
      {apoio && <div className="text-rise-fg-3 text-[12px] leading-[17px] truncate">{apoio}</div>}
    </div>
  );
}

/** Seletor segmentado (ex.: Lista | Kanban | Calendário). */
export function Segmentado<T extends string>({
  opcoes, valor, onChange, rotulo, className = "",
}: {
  opcoes: { valor: T; label: ReactNode; icone?: ReactNode }[];
  valor: T;
  onChange: (v: T) => void;
  rotulo?: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className={`inline-flex items-center bg-rise-bg border border-rise-line rounded-[8px] p-1 max-w-full overflow-x-auto ${className}`}>
      {opcoes.map((o) => {
        const on = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.valor)}
            className={`h-[30px] px-3.5 rounded-[6px] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
              on ? "bg-rise-raised text-brand" : "text-rise-fg-2 hover:text-rise-fg"
            }`}
          >
            {o.icone}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Abas sublinhadas. */
export function Abas<T extends string>({
  abas, valor, onChange, className = "",
}: {
  abas: { valor: T; label: ReactNode; contador?: number }[];
  valor: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={`flex gap-0.5 border-b border-rise-line overflow-x-auto ${className}`}>
      {abas.map((a) => {
        const on = a.valor === valor;
        return (
          <button
            key={a.valor}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(a.valor)}
            className={`px-3.5 py-2.5 -mb-px border-b-2 text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-2 transition-colors ${
              on ? "text-brand border-brand" : "text-rise-fg-2 border-transparent hover:text-rise-fg"
            }`}
          >
            {a.label}
            {a.contador !== undefined && (
              <span className={`num text-[11px] px-1.5 rounded-[5px] ${on ? "bg-brand-subtle text-brand" : "bg-rise-raised text-rise-fg-3"}`}>{a.contador}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
