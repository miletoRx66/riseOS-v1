import { campoBase } from "../common/FormFields";
import type { Campo, Respostas, ValorResposta } from "../../../lib/formularios";

const ok = "border-rise-line-3 hover:border-rise-fg-4 focus:border-brand focus:ring-brand/25";
const ruim = "border-neg focus:border-neg focus:ring-neg/25";

/** Perguntas de um formulário para responder (app e link público). */
export function CamposResposta({
  campos, valores, erros, onChange, desabilitado = false,
}: {
  campos: Campo[];
  valores: Respostas;
  erros: Record<string, string>;
  onChange: (id: string, v: ValorResposta | null) => void;
  desabilitado?: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      {campos.map((c, i) => {
        const v = valores[c.id];
        const erro = erros[c.id];
        const idc = `campo-${c.id}`;
        const desc = erro || c.ajuda ? `${idc}-msg` : undefined;
        const cls = `${campoBase} ${erro ? ruim : ok}`;
        const grupo = c.tipo === "escolha" || c.tipo === "multipla" || c.tipo === "sim_nao";

        const rotulo = (
          <span className="font-medium text-rise-fg text-[14px] leading-5">
            <span className="text-rise-fg-3 num mr-1.5">{i + 1}.</span>
            {c.rotulo}
            {c.obrigatorio && <span className="text-neg ml-1" aria-hidden>*</span>}
          </span>
        );

        let controle: React.ReactNode = null;
        switch (c.tipo) {
          case "texto_curto":
          case "email":
          case "numero":
          case "data":
            controle = (
              <input
                id={idc}
                type={c.tipo === "email" ? "email" : c.tipo === "data" ? "date" : "text"}
                inputMode={c.tipo === "numero" ? "decimal" : undefined}
                maxLength={c.tipo === "texto_curto" ? 300 : 200}
                className={`${cls} h-10`}
                value={typeof v === "string" || typeof v === "number" ? String(v) : ""}
                onChange={(e) => onChange(c.id, e.target.value)}
                aria-invalid={erro ? true : undefined}
                aria-describedby={desc}
                aria-required={c.obrigatorio || undefined}
                disabled={desabilitado}
              />
            );
            break;
          case "texto_longo":
            controle = (
              <textarea
                id={idc}
                rows={4}
                maxLength={5000}
                className={`${cls} py-2.5 resize-y leading-relaxed`}
                value={typeof v === "string" ? v : ""}
                onChange={(e) => onChange(c.id, e.target.value)}
                aria-invalid={erro ? true : undefined}
                aria-describedby={desc}
                aria-required={c.obrigatorio || undefined}
                disabled={desabilitado}
              />
            );
            break;
          case "escolha":
          case "multipla": {
            const multi = c.tipo === "multipla";
            const marcados = multi ? (Array.isArray(v) ? v : []) : typeof v === "string" ? [v] : [];
            controle = (
              <div className="flex flex-col gap-1.5">
                {(c.opcoes ?? []).map((o) => {
                  const on = marcados.includes(o);
                  return (
                    <label
                      key={o}
                      className={`flex items-center gap-3 min-h-10 px-3 py-2 rounded-[10px] border cursor-pointer transition-colors ${
                        on ? "border-brand-bd bg-brand-subtle/50" : "border-rise-line-3 hover:bg-rise-hover"
                      } ${desabilitado ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      <input
                        type={multi ? "checkbox" : "radio"}
                        name={idc}
                        className="size-4 flex-shrink-0"
                        checked={on}
                        disabled={desabilitado}
                        onChange={() => {
                          if (!multi) onChange(c.id, o);
                          else onChange(c.id, on ? marcados.filter((x) => x !== o) : [...marcados, o]);
                        }}
                      />
                      <span className="text-rise-fg text-[14px]">{o}</span>
                    </label>
                  );
                })}
              </div>
            );
            break;
          }
          case "sim_nao":
            controle = (
              <div className="flex gap-2">
                {[
                  { valor: true, label: "Sim" },
                  { valor: false, label: "Não" },
                ].map((op) => {
                  const on = v === op.valor;
                  return (
                    <button
                      key={op.label}
                      type="button"
                      aria-pressed={on}
                      disabled={desabilitado}
                      onClick={() => onChange(c.id, on && !c.obrigatorio ? null : op.valor)}
                      className={`h-10 px-5 rounded-[10px] border text-[14px] font-semibold transition-colors ${
                        on ? "border-brand-bd bg-brand-subtle text-brand" : "border-rise-line-3 text-rise-fg-2 hover:bg-rise-hover"
                      }`}
                    >
                      {op.label}
                    </button>
                  );
                })}
              </div>
            );
            break;
        }

        return grupo ? (
          <fieldset key={c.id} className="flex flex-col gap-2 min-w-0" aria-describedby={desc}>
            <legend className="mb-2">{rotulo}</legend>
            {c.ajuda && <p className="text-rise-fg-3 text-[12px] -mt-1 mb-1">{c.ajuda}</p>}
            {controle}
            {erro && <p id={`${idc}-msg`} className="text-neg text-[12px]">{erro}</p>}
          </fieldset>
        ) : (
          <div key={c.id} className="flex flex-col gap-2 min-w-0">
            <label htmlFor={idc}>{rotulo}</label>
            {c.ajuda && !erro && <p className="text-rise-fg-3 text-[12px] -mt-1">{c.ajuda}</p>}
            {controle}
            {(erro || c.ajuda) && erro && <p id={`${idc}-msg`} className="text-neg text-[12px]">{erro}</p>}
            {!erro && c.ajuda && <span id={`${idc}-msg`} className="sr-only">{c.ajuda}</span>}
          </div>
        );
      })}
    </div>
  );
}
