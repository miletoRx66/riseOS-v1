import type { KrSnapshotDB } from "../../../lib/services/okrs";

const W = 240;
const H = 40;
const PAD = 3;

function dataCurta(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/**
 * Evolução do valor de um key result ao longo do tempo (kr_snapshots).
 * Escala de 0 até o maior entre a meta e o maior valor registrado,
 * para a linha mostrar a distância até a meta.
 */
export function EvolucaoKR({
  pontos,
  meta,
  cor,
  unidade,
}: {
  pontos: KrSnapshotDB[];
  meta: number;
  cor: string;
  unidade?: string | null;
}) {
  if (pontos.length === 0) return null;

  const ultimo = pontos[pontos.length - 1];
  if (pontos.length === 1) {
    return (
      <p className="text-rise-fg-3 text-[11px] mb-2">
        Registrado em {dataCurta(ultimo.criado_em)}. A evolução aparece a partir da próxima atualização.
      </p>
    );
  }

  const max = Math.max(meta, ...pontos.map((p) => p.valor), 1);
  const x = (i: number) => PAD + (i / (pontos.length - 1)) * (W - PAD * 2);
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2);
  const linha = pontos.map((p, i) => `${x(i)},${y(p.valor)}`).join(" ");
  const primeiro = pontos[0];
  const variacao = ultimo.valor - primeiro.valor;
  const fmt = (v: number) => v.toLocaleString("pt-BR");

  return (
    <div className="mb-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-[320px] h-10"
        role="img"
        aria-label={`Evolução de ${fmt(primeiro.valor)} para ${fmt(ultimo.valor)} ${unidade ?? ""} em ${pontos.length} atualizações`}
      >
        <line x1={PAD} x2={W - PAD} y1={y(meta)} y2={y(meta)} stroke="currentColor" strokeDasharray="3 3" className="text-rise-line" />
        <polyline points={linha} fill="none" stroke={cor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(pontos.length - 1)} cy={y(ultimo.valor)} r={3} fill={cor} />
      </svg>
      <p className="text-rise-fg-3 text-[11px]">
        {pontos.length} atualizações desde {dataCurta(primeiro.criado_em)} ·{" "}
        <span style={{ color: variacao >= 0 ? cor : "var(--rise-neg)" }}>
          {variacao >= 0 ? "+" : ""}
          {fmt(variacao)} {unidade ?? ""}
        </span>{" "}
        · linha tracejada = meta
      </p>
    </div>
  );
}
