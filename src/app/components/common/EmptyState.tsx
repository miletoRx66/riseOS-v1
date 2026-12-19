import { Button } from "./Button";

// Rise Design System — estado vazio
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  compact?: boolean;
}

export function EmptyState({ icon, title, description, action, compact = false }: EmptyStateProps) {
  return (
    <div className={`border border-dashed border-rise-line-3 rounded-[12px] text-center flex flex-col items-center ${compact ? "px-6 py-8" : "px-8 py-14"}`}>
      {icon && (
        <div className="size-11 mb-4 rounded-[12px] bg-rise-raised border border-rise-line-3 text-rise-fg-3 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="font-semibold text-rise-fg text-[15px]">{title}</h3>
      {description && <p className="text-rise-fg-3 text-[13px] mt-1.5 max-w-sm">{description}</p>}
      {action && (
        <Button size="sm" className="mt-5" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
