import { InputHTMLAttributes, forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = "", ...props }, ref) => {
    return (
      <div className="flex flex-col gap-2">
        {label && (
          <label className="font-medium text-rise-fg text-[14px]">
            {label}
            {props.required && <span className="text-neg ml-1">*</span>}
          </label>
        )}
        <input
          ref={ref}
          className={`bg-rise-raised border rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] transition-colors focus:outline-none ${
            error
              ? "border-neg focus:border-neg"
              : "border-rise-line focus:border-brand"
          } ${className}`}
          {...props}
        />
        {error && (
          <p className="font-normal text-neg text-[12px]">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p className="font-normal text-rise-fg-2 text-[12px]">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

interface TextAreaProps extends InputHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  rows?: number;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ label, error, helperText, rows = 4, className = "", ...props }, ref) => {
    return (
      <div className="flex flex-col gap-2">
        {label && (
          <label className="font-medium text-rise-fg text-[14px]">
            {label}
            {props.required && <span className="text-neg ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          rows={rows}
          className={`bg-rise-raised border rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] transition-colors focus:outline-none resize-none ${
            error
              ? "border-neg focus:border-neg"
              : "border-rise-line focus:border-brand"
          } ${className}`}
          {...props}
        />
        {error && (
          <p className="font-normal text-neg text-[12px]">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p className="font-normal text-rise-fg-2 text-[12px]">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

TextArea.displayName = "TextArea";

interface SelectProps extends InputHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options: { value: string; label: string }[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, options, className = "", ...props }, ref) => {
    return (
      <div className="flex flex-col gap-2">
        {label && (
          <label className="font-medium text-rise-fg text-[14px]">
            {label}
            {props.required && <span className="text-neg ml-1">*</span>}
          </label>
        )}
        <select
          ref={ref}
          className={`bg-rise-raised border rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] transition-colors focus:outline-none ${
            error
              ? "border-neg focus:border-neg"
              : "border-rise-line focus:border-brand"
          } ${className}`}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && (
          <p className="font-normal text-neg text-[12px]">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p className="font-normal text-rise-fg-2 text-[12px]">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = "Select";
