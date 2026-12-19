// Rise Design System — carregando
interface LoadingProps {
  size?: "sm" | "md" | "lg";
  text?: string;
}

const sizeClasses = {
  sm: "size-5 border-2",
  md: "size-8 border-2",
  lg: "size-12 border-[3px]",
};

export function Loading({ size = "md", text }: LoadingProps) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 p-8">
      <div className={`${sizeClasses[size]} border-rise-line-3 border-t-brand rounded-full animate-spin`} aria-hidden />
      <p className={text ? "text-rise-fg-3 text-[13px]" : "sr-only"}>{text ?? "Carregando…"}</p>
    </div>
  );
}

/** Bloco cinza animado para indicar conteúdo carregando. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[8px] bg-rise-raised ${className}`} aria-hidden />;
}
