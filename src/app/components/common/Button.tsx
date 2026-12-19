import { ButtonHTMLAttributes, forwardRef } from "react";
import { Loader2 } from "lucide-react";

// Rise Design System — botões
// primary  = inverso (branco no escuro / preto no claro): ação principal da tela
// secondary = superfície elevada; outline = borda; ghost = só texto; danger = destrutivo
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: React.ReactNode;
}

const variantStyles: Record<Variant, string> = {
  primary: "bg-inverse text-on-inverse hover:bg-inverse-hover",
  secondary: "bg-rise-raised text-rise-fg border border-rise-line-3 hover:bg-rise-hover",
  outline: "bg-transparent text-rise-fg border border-rise-line-3 hover:bg-rise-hover",
  ghost: "bg-transparent text-rise-fg-2 hover:bg-rise-hover hover:text-rise-fg",
  danger: "bg-err-bg text-err-tx border border-err-bd hover:bg-neg hover:text-white hover:border-neg",
};

const sizeStyles: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-[8px]",
  md: "h-10 px-4 text-[14px] rounded-[10px]",
  lg: "h-12 px-5 text-[15px] rounded-[12px]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", loading = false, children, className = "", disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-colors active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0 ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={size === "sm" ? 14 : 16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  ),
);

Button.displayName = "Button";
