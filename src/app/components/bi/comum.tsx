import type { ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

// ── Formatação ────────────────────────────────────────────────────────────────

export function fmtBRL(v: number): string {
  const s = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1_000_000_000) return `${s}R$ ${(a / 1_000_000_000).toFixed(1)}B`;
  if (a >= 1_000_000) return `${s}R$ ${(a / 1_000_000).toFixed(1)}M`;
  if (a >= 1_000) return `${s}R$ ${(a / 1_000).toFixed(0)}K`;
  return `${s}R$ ${a.toFixed(0)}`;
}
export const fmtPct = (v: number) => `${v.toFixed(1)}%`;
export const fmtNum = (v: number) => v.toLocaleString("pt-BR");
export function fmtVar(v: number | null): string {
  if (v === null) return "—";
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
}

// ── Estilos de gráfico (recharts) ────────────────────────────────────────────

export const eixo = { tick: { fill: "var(--rise-fg-3)", fontSize: 11 }, axisLine: false, tickLine: false } as const;
export const grade = { strokeDasharray: "3 3", stroke: "var(--rise-line)" } as const;

// ── Peças visuais ─────────────────────────────────────────────────────────────

export function CartaoKpi({ icone, cor, rotulo, valor, valorCls = "text-rise-fg", apoio, selo }: {
  icone: ReactNode; cor: string; rotulo: string; valor: string; valorCls?: string; apoio: ReactNode; selo?: ReactNode;
}) {
  return (
    <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5">
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${cor}`}>{icone}</div>
        {selo}
      </div>
      <p className="text-rise-fg-3 text-[12px] mb-1">{rotulo}</p>
      <p className={`text-[26px] font-semibold leading-tight ${valorCls}`}>{valor}</p>
      <p className="text-rise-fg-3 text-[11px] mt-1">{apoio}</p>
    </div>
  );
}

export function SeloVariacao({ v, sufixo = "no mês" }: { v: number | null; sufixo?: string }) {
  if (v === null) return null;
  const Icone = v >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`flex items-center gap-1 text-[12px] whitespace-nowrap ${v >= 0 ? "text-pos" : "text-neg"}`}>
      <Icone size={12} />{fmtVar(v)} {sufixo}
    </span>
  );
}

export function PainelBI({ titulo, descricao, acao, children, className = "" }: {
  titulo: string; descricao?: string; acao?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={`bg-rise-surface border border-rise-line-2 rounded-[14px] p-6 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-rise-fg text-[16px] font-semibold">{titulo}</h2>
          {descricao && <p className="text-rise-fg-3 text-[12px] mt-0.5">{descricao}</p>}
        </div>
        {acao && <div className="flex-shrink-0">{acao}</div>}
      </div>
      {children}
    </div>
  );
}

export function SemDados({ texto, altura = 200 }: { texto: string; altura?: number }) {
  return (
    <div className="flex items-center justify-center text-center text-rise-fg-3 text-[13px] px-4" style={{ height: altura }}>
      {texto}
    </div>
  );
}

export function Carregando() {
  return (
    <div className="py-24 flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      <p className="text-rise-fg-2 text-[14px]">Carregando indicadores...</p>
    </div>
  );
}

export function ErroBI({ msg }: { msg: string }) {
  return (
    <div className="rounded-[14px] border border-neg/40 bg-neg/10 px-4 py-3 text-rise-fg-2 text-[13px]">
      Não foi possível carregar os indicadores: {msg}
    </div>
  );
}

/** Barra horizontal simples (rótulo, valor e % do maior). */
export function ListaBarras({ itens, formatar = fmtNum }: {
  itens: { chave: string; rotulo: string; valor: number; cor?: string; extra?: ReactNode }[];
  formatar?: (v: number) => string;
}) {
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)));
  return (
    <div className="space-y-3">
      {itens.map((i) => (
        <div key={i.chave}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-rise-fg text-[13px] truncate min-w-0" title={i.rotulo}>{i.rotulo}</span>
            <span className="text-rise-fg-2 text-[12px] font-semibold flex-shrink-0 whitespace-nowrap">{formatar(i.valor)}{i.extra}</span>
          </div>
          <div className="w-full bg-rise-raised rounded-full h-1.5">
            <div className="h-1.5 rounded-full" style={{ width: `${(Math.abs(i.valor) / max) * 100}%`, backgroundColor: i.cor ?? "var(--rise-brand)" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function TooltipSimples({ active, payload, label, formatar = fmtNum }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-rise-raised border border-rise-line rounded-lg p-3 text-[12px]">
      <p className="text-rise-fg-2 mb-1">{label}</p>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color || p.fill }}>{p.name}: {formatar(p.value ?? 0)}</p>
      ))}
    </div>
  );
}
