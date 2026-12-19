interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "error" | "info";
  size?: "sm" | "md" | "lg";
}

const variantStyles = {
  default: "bg-rise-raised text-rise-fg-2",
  success: "bg-pos/20 text-pos",
  warning: "bg-warn/20 text-warn",
  error: "bg-neg/20 text-neg",
  info: "bg-brand/20 text-brand",
};

const sizeStyles = {
  sm: "px-2 py-0.5 text-[11px]",
  md: "px-2 py-1 text-[12px]",
  lg: "px-3 py-1.5 text-[14px]",
};

export function Badge({ children, variant = "default", size = "md" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded font-medium ${variantStyles[variant]} ${sizeStyles[size]}`}
    >
      {children}
    </span>
  );
}
