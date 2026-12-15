import { useEffect, useState } from "react";
import { History, Loader2 } from "lucide-react";
import { getAtividades, type AtividadeDB } from "../../../lib/services/atividades";
import { descreverAtividade } from "../../../lib/descreverAtividade";

function quando(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Histórico de alterações da tarefa (quem mudou o quê e quando).
 * `versao` força recarregar depois de uma alteração feita na própria tela.
 */
export function HistoricoTarefa({ tarefaId, versao = 0 }: { tarefaId: string; versao?: number }) {
  const [itens, setItens] = useState<AtividadeDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [expandido, setExpandido] = useState(false);

  useEffect(() => {
    getAtividades(tarefaId)
      .then((r) => { setItens(r); setErro(false); })
      .catch(() => setErro(true))
      .finally(() => setLoading(false));
  }, [tarefaId, versao]);

  const visiveis = expandido ? itens : itens.slice(0, 6);

  return (
    <div className="bg-rise-surface border border-rise-line rounded-lg p-6">
      <h2 className="text-rise-fg text-[18px] font-semibold mb-4 flex items-center gap-2">
        <History size={18} className="text-rise-fg-3" />
        Histórico
      </h2>

      {loading ? (
        <div className="flex justify-center py-4">
          <Loader2 size={18} className="text-[#14E9BC] animate-spin" />
        </div>
      ) : erro ? (
        <p className="text-rise-fg-3 text-[13px]">Não foi possível carregar o histórico.</p>
      ) : itens.length === 0 ? (
        <p className="text-rise-fg-3 text-[13px]">Nenhuma alteração registrada.</p>
      ) : (
        <>
          <ol className="relative border-l border-rise-line ml-1.5 space-y-4">
            {visiveis.map((a) => (
              <li key={a.id} className="pl-4 relative">
                <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-[#14E9BC]" />
                <p className="text-rise-fg-2 text-[13px] leading-snug">
                  <span className="text-rise-fg font-semibold">{a.usuario?.nome ?? "Sistema"}</span>{" "}
                  {descreverAtividade(a)}
                </p>
                <p className="text-rise-fg-4 text-[11px] mt-0.5">{quando(a.criado_em)}</p>
              </li>
            ))}
          </ol>
          {itens.length > 6 && (
            <button
              onClick={() => setExpandido((v) => !v)}
              className="mt-4 text-[12px] text-rise-fg-3 hover:text-[#14E9BC] transition-colors"
            >
              {expandido ? "Mostrar menos" : `Ver todo o histórico (${itens.length})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
