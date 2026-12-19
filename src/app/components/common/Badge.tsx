// Rise Design System — etiquetas de status (tons se ajustam ao tema claro/escuro)
export type BadgeVariant = "default" | "success" | "warning" | "error" | "info" | "brand";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: "sm" | "md" | "lg";
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-neu-bg text-neu-tx border-neu-bd",
  success: "bg-ok-bg text-ok-tx border-ok-bd",
  warning: "bg-warn-bg text-warn-tx border-warn-bd",
  error: "bg-err-bg text-err-tx border-err-bd",
  info: "bg-info-bg text-info-tx border-info-bd",
  brand: "bg-brand-subtle text-brand border-brand-bd",
};

const sizeStyles = {
  sm: "h-5 px-1.5 text-[11px] rounded-[5px]",
  md: "h-[22px] px-2 text-[11px] rounded-[6px]",
  lg: "h-7 px-2.5 text-[13px] rounded-[8px]",
};

export function Badge({ children, variant = "default", size = "md", dot = false, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border font-semibold whitespace-nowrap ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
