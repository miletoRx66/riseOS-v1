import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

// Rise Design System — janela (no celular abre como folha de baixo para cima)
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}

const larguras = { sm: "sm:max-w-md", md: "sm:max-w-2xl", lg: "sm:max-w-4xl" };

export function Modal({ isOpen, onClose, title, description, children, footer, size = "md" }: ModalProps) {
  const tituloId = useId();
  const painel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const anterior = document.activeElement as HTMLElement | null;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", handleEscape);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    painel.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px]" aria-hidden />

      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        className={`relative w-full ${larguras[size]} max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-rise-surface border border-rise-line-3 rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)] focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-rise-line-3" aria-hidden />

        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-rise-line">
          <div className="min-w-0">
            <h2 id={tituloId} className="font-semibold text-rise-fg text-[17px] leading-snug">{title}</h2>
            {description && <p className="text-rise-fg-3 text-[13px] mt-1">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="shrink-0 -mr-1.5 size-8 inline-flex items-center justify-center rounded-[8px] text-rise-fg-3 hover:text-rise-fg hover:bg-rise-hover transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">{children}</div>

        {footer && (
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-5 sm:px-6 py-4 border-t border-rise-line">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
