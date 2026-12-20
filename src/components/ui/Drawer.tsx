import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  placement?: "responsive" | "bottom" | "right";
  className?: string;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  placement = "responsive",
  className,
}: DrawerProps) {
  const positionClasses =
    placement === "bottom"
      ? "inset-x-0 bottom-0 max-h-[88vh] rounded-t-xl border-t"
      : placement === "right"
        ? "inset-y-0 right-0 w-full max-w-[420px] border-l"
        : "inset-x-0 bottom-0 max-h-[90vh] rounded-t-xl border-t md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-full md:max-w-[420px] md:rounded-none md:border-t-0 md:border-l";

  const showMobileHandle = placement !== "right";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-[var(--bg-overlay)] backdrop-blur-[2px]"
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 flex flex-col bg-surface-elevated border-border-subtle text-content-primary shadow-modal",
            "focus:outline-none",
            positionClasses,
            className,
          )}
        >
          {showMobileHandle ? (
            <div
              className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border-default md:hidden shrink-0"
              aria-hidden="true"
            />
          ) : null}

          <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4 shrink-0">
            <div className="min-w-0 space-y-0.5">
              <DialogPrimitive.Title className="text-section-title text-content-primary truncate">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="text-xs text-content-secondary">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>

            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close panel"
                className="inline-flex h-9 w-9 md:h-8 md:w-8 items-center justify-center rounded-md text-content-muted hover:bg-surface-subtle hover:text-content-primary transition-colors shrink-0"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer ? (
            <div className="border-t border-border-subtle bg-surface-elevated px-5 py-3 pb-safe shrink-0">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
