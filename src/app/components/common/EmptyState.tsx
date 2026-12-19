interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-rise-surface border border-rise-line rounded-lg p-12 text-center">
      {icon && (
        <div className="flex items-center justify-center mb-4 text-rise-fg-4">
          {icon}
        </div>
      )}
      <h3 className="font-semibold text-rise-fg text-[18px] mb-2">
        {title}
      </h3>
      {description && (
        <p className="font-normal text-rise-fg-2 text-[14px] mb-6">
          {description}
        </p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className="bg-inverse text-on-inverse px-6 py-3 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
