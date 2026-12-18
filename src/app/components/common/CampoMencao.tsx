import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Users } from "lucide-react";
import { sugerirAlvos, termoEmDigitacao, separarMencoes, type AlvoMencao } from "../../../lib/mencoes";

interface Props {
  value: string;
  onChange: (v: string) => void;
  alvos: AlvoMencao[];
  onSubmit?: () => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  className?: string;
}

/** Textarea que sugere pessoas e departamentos ao digitar "@". */
export function CampoMencao({ value, onChange, alvos, onSubmit, placeholder, rows = 3, disabled, className }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(0);
  const [indice, setIndice] = useState(0);
  const [fechado, setFechado] = useState(false);

  const digitando = useMemo(() => termoEmDigitacao(value, cursor), [value, cursor]);
  const sugestoes = useMemo(
    () => (digitando && !fechado ? sugerirAlvos(digitando.termo, alvos) : []),
    [digitando, fechado, alvos],
  );

  function escolher(alvo: AlvoMencao) {
    if (!digitando) return;
    const antes = value.slice(0, digitando.inicio);
    const depois = value.slice(cursor);
    const novo = `${antes}@${alvo.nome} ${depois.replace(/^\s+/, "")}`;
    const pos = antes.length + alvo.nome.length + 2;
    onChange(novo);
    setCursor(pos);
    setIndice(0);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (sugestoes.length) {
      if (e.key === "ArrowDown") { e.preventDefault(); setIndice((i) => (i + 1) % sugestoes.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setIndice((i) => (i - 1 + sugestoes.length) % sugestoes.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); escolher(sugestoes[Math.min(indice, sugestoes.length - 1)]); return; }
      if (e.key === "Escape") { e.preventDefault(); setFechado(true); return; }
    }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && onSubmit) {
      e.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        rows={rows}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setCursor(e.target.selectionStart ?? e.target.value.length);
          setFechado(false);
          setIndice(0);
        }}
        onKeyUp={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
        onClick={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setFechado(true), 150)}
        onFocus={() => setFechado(false)}
        className={className ?? "w-full bg-rise-raised border border-rise-line rounded-lg p-4 text-rise-fg text-[14px] focus:border-[#14E9BC] focus:outline-none resize-none"}
      />
      {sugestoes.length > 0 && (
        <div className="absolute left-0 right-0 bottom-full mb-1 z-30 bg-rise-surface border border-rise-line rounded-lg shadow-xl overflow-hidden max-w-sm">
          {sugestoes.map((a, i) => (
            <button
              key={`${a.tipo}-${a.id}`}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); escolher(a); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] ${i === indice ? "bg-rise-raised text-[#14E9BC]" : "text-rise-fg hover:bg-rise-raised"}`}
            >
              {a.tipo === "departamento" ? (
                <span className="w-6 h-6 rounded-md bg-[#6B8AFF]/20 text-[#6B8AFF] flex items-center justify-center"><Users size={13} /></span>
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#14E9BC]/20 text-[#14E9BC] flex items-center justify-center text-[11px] font-semibold">
                  {a.nome.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="flex-1 truncate">{a.nome}</span>
              {a.tipo === "departamento" && <span className="text-rise-fg-4 text-[11px]">departamento</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Texto com as menções destacadas. */
export function TextoComMencoes({ texto, alvos, className }: { texto: string; alvos: AlvoMencao[]; className?: string }) {
  return (
    <p className={className}>
      {separarMencoes(texto, alvos).map((t, i) =>
        t.alvo ? (
          <span key={i} className={t.alvo.tipo === "departamento" ? "text-[#6B8AFF] font-medium" : "text-[#14E9BC] font-medium"}>
            {t.texto}
          </span>
        ) : (
          <span key={i}>{t.texto}</span>
        ),
      )}
    </p>
  );
}
