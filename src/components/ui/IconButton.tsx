import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type IconButtonVariant = "secondary" | "ghost" | "primary";
export type IconButtonSize = "sm" | "md";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  "aria-label": string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  active?: boolean;
  icon: ReactNode;
}

const variantStyles: Record<IconButtonVariant, string> = {
  secondary:
    "bg-surface text-content-secondary border border-border hover:bg-surface-subtle hover:text-content-primary",
  ghost:
    "bg-transparent text-content-secondary border border-transparent hover:bg-surface-subtle hover:text-content-primary",
  primary:
    "bg-accent text-accent-foreground border border-transparent hover:bg-accent-hover",
};

const sizeStyles: Record<IconButtonSize, string> = {
  sm: "h-11 w-11 md:h-8 md:w-8",
  md: "h-11 w-11 md:h-9 md:w-9",
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant = "ghost",
      size = "md",
      active = false,
      type = "button",
      icon,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={active || undefined}
        className={cn(
          "inline-flex items-center justify-center rounded-md shrink-0 select-none",
          "transition-colors duration-150 active:scale-[0.97]",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          variantStyles[variant],
          sizeStyles[size],
          active && "bg-accent-subtle text-accent border-accent/30",
          className,
        )}
        {...props}
      >
        <span className="inline-flex items-center justify-center" aria-hidden="true">
          {icon}
        </span>
      </button>
    );
  },
);

IconButton.displayName = "IconButton";
