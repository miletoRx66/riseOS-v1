import { AlertTriangle, CheckCircle2, Info, XCircle, X } from "lucide-react";

// Rise Design System — aviso em linha (erro de formulário, aviso de página etc.)
type Tone = "success" | "warning" | "error" | "info";

interface AlertProps {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

const tones: Record<Tone, { cls: string; Icon: typeof Info }> = {
  success: { cls: "bg-ok-bg border-ok-bd text-ok-tx", Icon: CheckCircle2 },
  warning: { cls: "bg-warn-bg border-warn-bd text-warn-tx", Icon: AlertTriangle },
  error: { cls: "bg-err-bg border-err-bd text-err-tx", Icon: XCircle },
  info: { cls: "bg-info-bg border-info-bd text-info-tx", Icon: Info },
};

export function Alert({ tone = "info", title, children, onClose, className = "" }: AlertProps) {
  const { cls, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 border rounded-[10px] px-4 py-3 ${cls} ${className}`}
    >
      <Icon size={18} className="shrink-0 mt-px" aria-hidden />
      <div className="flex-1 min-w-0 text-[13px] leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "text-rise-fg-2" : "text-rise-fg"}>{children}</div>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Fechar aviso" className="shrink-0 opacity-70 hover:opacity-100">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
