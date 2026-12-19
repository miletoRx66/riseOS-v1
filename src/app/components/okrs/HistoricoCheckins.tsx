import { tint } from "../../../lib/cor";
import { useState } from "react";
import type { Confianca, KrSnapshotDB } from "../../../lib/services/okrs";

export const CONFIANCA: Record<Confianca, { rotulo: string; cor: string }> = {
  alta: { rotulo: "Confiança alta", cor: "var(--rise-pos)" },
  media: { rotulo: "Confiança média", cor: "var(--rise-warn)" },
  baixa: { rotulo: "Confiança baixa", cor: "var(--rise-neg)" },
};

function dataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Lista dos check-ins de um KR (mais recente primeiro). Pontos sem confiança nem comentário são atualizações antigas e ficam de fora. */
export function HistoricoCheckins({ pontos, unidade }: { pontos: KrSnapshotDB[]; unidade?: string | null }) {
  const [todos, setTodos] = useState(false);
  const checkins = pontos.filter((p) => p.confianca || p.comentario).slice().reverse();
  if (checkins.length === 0) return null;
  const visiveis = todos ? checkins : checkins.slice(0, 3);

  return (
    <div className="mt-3 space-y-2">
      {visiveis.map((c) => {
        const conf = c.confianca ? CONFIANCA[c.confianca] : null;
        return (
          <div key={c.id} className="bg-rise-raised rounded-lg px-3 py-2 text-[12px]">
            <div className="flex items-center gap-2 flex-wrap text-rise-fg-3">
              <span className="text-rise-fg font-medium">{c.autor?.nome ?? "Alguém"}</span>
              <span>·</span>
              <span>{dataHora(c.criado_em)}</span>
              <span>·</span>
              <span className="text-rise-fg-2">
                {Number(c.valor).toLocaleString("pt-BR")} {unidade}
              </span>
              {conf && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{ backgroundColor: `${tint(conf.cor, 0x20)}`, color: conf.cor }}
                >
                  {conf.rotulo}
                </span>
              )}
            </div>
            {c.comentario && <p className="text-rise-fg-2 mt-1 whitespace-pre-wrap break-words">{c.comentario}</p>}
          </div>
        );
      })}
      {checkins.length > 3 && (
        <button
          type="button"
          onClick={() => setTodos((v) => !v)}
          className="text-rise-fg-3 hover:text-rise-fg text-[12px]"
        >
          {todos ? "Mostrar menos" : `Ver todos os ${checkins.length} check-ins`}
        </button>
      )}
    </div>
  );
}
