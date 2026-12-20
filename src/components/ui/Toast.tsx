import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "@/app/ThemeProvider";

export function Toaster() {
  const { resolvedTheme } = useTheme();

  return (
    <SonnerToaster
      theme={resolvedTheme}
      position="bottom-right"
      closeButton={false}
      duration={5000}
      toastOptions={{
        classNames: {
          toast:
            "bg-surface-elevated text-content-primary border border-border shadow-popover rounded-md font-sans text-sm",
          description: "text-content-secondary text-xs",
          actionButton:
            "bg-accent text-accent-foreground hover:bg-accent-hover rounded-sm px-2.5 py-1 text-xs font-medium",
          cancelButton:
            "bg-surface-subtle text-content-secondary hover:text-content-primary rounded-sm px-2.5 py-1 text-xs font-medium",
        },
      }}
    />
  );
}
