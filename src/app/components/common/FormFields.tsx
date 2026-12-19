import { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, forwardRef, useId } from "react";

// Rise Design System — campos de formulário
// Fundo "afundado" (cor da página) com borda sutil; foco com anel na cor da marca.
export const campoBase =
  "w-full bg-rise-bg border rounded-[10px] px-3 text-rise-fg text-[14px] placeholder:text-rise-fg-4 transition-colors focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed";
const campoOk = "border-rise-line-3 hover:border-rise-fg-4 focus:border-brand focus:ring-brand/25";
const campoErro = "border-neg focus:border-neg focus:ring-neg/25";

interface CampoProps {
  label?: string;
  error?: string;
  helperText?: string;
}

function Moldura({
  id, label, error, helperText, required, children,
}: CampoProps & { id: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="font-medium text-rise-fg-2 text-[13px]">
          {label}
          {required && <span className="text-neg ml-1" aria-hidden>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-neg text-[12px]">{error}</p>
      ) : helperText ? (
        <p id={`${id}-msg`} className="text-rise-fg-3 text-[12px]">{helperText}</p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & CampoProps;

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = "", id, ...props }, ref) => {
    const auto = useId();
    const cid = id ?? auto;
    return (
      <Moldura id={cid} label={label} error={error} helperText={helperText} required={props.required}>
        <input
          ref={ref}
          id={cid}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? `${cid}-msg` : undefined}
          className={`${campoBase} h-10 ${error ? campoErro : campoOk} ${className}`}
          {...props}
        />
      </Moldura>
    );
  },
);
Input.displayName = "Input";

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & CampoProps;

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ label, error, helperText, rows = 4, className = "", id, ...props }, ref) => {
    const auto = useId();
    const cid = id ?? auto;
    return (
      <Moldura id={cid} label={label} error={error} helperText={helperText} required={props.required}>
        <textarea
          ref={ref}
          id={cid}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? `${cid}-msg` : undefined}
          className={`${campoBase} py-2.5 resize-none leading-relaxed ${error ? campoErro : campoOk} ${className}`}
          {...props}
        />
      </Moldura>
    );
  },
);
TextArea.displayName = "TextArea";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> &
  CampoProps & { options: { value: string; label: string }[] };

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, options, className = "", id, ...props }, ref) => {
    const auto = useId();
    const cid = id ?? auto;
    return (
      <Moldura id={cid} label={label} error={error} helperText={helperText} required={props.required}>
        <select
          ref={ref}
          id={cid}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? `${cid}-msg` : undefined}
          className={`${campoBase} h-10 pr-8 ${error ? campoErro : campoOk} ${className}`}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </Moldura>
    );
  },
);
Select.displayName = "Select";
