import { Link } from "react-router";
import { ClipboardList, Globe } from "lucide-react";
import { Badge } from "../common/Badge";
import { STATUS_FORMULARIO } from "../../../lib/formularios";
import type { FormularioDB } from "../../../lib/services/formularios";

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/** Grade de cartões de formulários (página Formulários e área de trabalho). */
export function ListaFormularios({
  formularios, nomeArea, mostrarRespostas,
}: {
  formularios: FormularioDB[];
  nomeArea?: (id: string) => string;
  mostrarRespostas: (f: FormularioDB) => boolean;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
      {formularios.map((f) => {
        const st = STATUS_FORMULARIO[f.status];
        return (
          <Link
            key={f.id}
            to={`/formularios/${f.id}`}
            className="group bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 flex flex-col gap-3 hover:border-rise-line-3 hover:bg-rise-hover transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="size-9 rounded-[10px] bg-rise-raised border border-rise-line-3 grid place-items-center text-rise-fg-3 group-hover:text-brand transition-colors flex-shrink-0">
                <ClipboardList size={18} />
              </span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {f.publico && (
                  <Badge variant="info"><Globe size={11} /> Público</Badge>
                )}
                <Badge variant={st.tom}>{st.rotulo}</Badge>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-rise-fg text-[15px] leading-5 font-semibold line-clamp-2">{f.titulo}</p>
              {f.descricao && <p className="text-rise-fg-3 text-[13px] mt-1 line-clamp-2">{f.descricao}</p>}
            </div>
            <div className="mt-auto flex items-center justify-between gap-3 text-[12px] text-rise-fg-3 pt-1">
              <span className="truncate">
                {nomeArea ? `${nomeArea(f.departamento_id)} · ` : ""}
                {f.campos.length} {f.campos.length === 1 ? "pergunta" : "perguntas"}
              </span>
              {mostrarRespostas(f) ? (
                <span className="num flex-shrink-0">
                  {f.total_respostas} {f.total_respostas === 1 ? "resposta" : "respostas"}
                </span>
              ) : (
                <span className="flex-shrink-0">Atualizado {data(f.atualizado_em)}</span>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
