import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: ReactNode;
  trailingAction?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      className,
      label,
      hint,
      error,
      leadingIcon,
      trailingAction,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [errorId, hintId].filter(Boolean).join(" ") || undefined;

    return (
      <div className="w-full space-y-1.5">
        {label ? (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-content-secondary"
          >
            {label}
          </label>
        ) : null}

        <div className="relative flex items-center">
          {leadingIcon ? (
            <span
              className="pointer-events-none absolute left-3 inline-flex text-content-muted"
              aria-hidden="true"
            >
              {leadingIcon}
            </span>
          ) : null}

          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              "w-full h-11 md:h-9 rounded-md bg-surface border border-border px-3 text-sm text-content-primary",
              "placeholder:text-content-muted transition-colors duration-150",
              "hover:border-border-strong focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              error && "border-status-danger focus:border-status-danger",
              Boolean(leadingIcon) && "pl-9",
              Boolean(trailingAction) && "pr-9",
              className,
            )}
            {...props}
          />

          {trailingAction ? (
            <div className="absolute right-1.5 inline-flex items-center">
              {trailingAction}
            </div>
          ) : null}
        </div>

        {error ? (
          <p id={errorId} className="text-xs text-status-danger">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-content-muted">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
