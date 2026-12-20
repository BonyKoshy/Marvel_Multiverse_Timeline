import { Layers, Monitor, Moon, Search, Sun } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useTheme } from "@/app/ThemeProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
} from "@/components/ui";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type { ThemePreference } from "@/types/theme";
import type { AppRoute } from "@/types/ui";
import { ROUTE_TITLES } from "./navigationConfig";

export function TopBar() {
  const { pathname } = useLocation();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const setCommandSearchOpen = useUiStore((s) => s.setCommandSearchOpen);
  const activeSearch = useFilterStore((s) => s.search);

  const currentTitle =
    ROUTE_TITLES[pathname as AppRoute] ?? "Marvel Tracker";

  const ThemeIcon =
    theme === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <header className="sticky top-0 z-20 flex h-[52px] md:h-14 items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4 md:px-6">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Compact mobile brand mark */}
        <span
          aria-hidden="true"
          className="inline-flex md:hidden h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground shrink-0"
        >
          <Layers className="h-4 w-4" strokeWidth={2} />
        </span>
        <span className="text-sm font-semibold text-content-primary truncate">
          {currentTitle}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Global Quick Search Trigger (Desktop pill + Mobile icon button) */}
        <button
          type="button"
          onClick={() => setCommandSearchOpen(true)}
          aria-label="Open quick catalog search"
          className="hidden sm:inline-flex items-center gap-2 h-8 px-2.5 rounded-md border border-border bg-surface-subtle/60 hover:bg-surface-subtle text-xs text-content-muted hover:text-content-primary transition-colors max-w-[210px]"
        >
          <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">
            {activeSearch.trim() ? `Search: ${activeSearch.trim()}` : "Quick search..."}
          </span>
          <kbd className="ml-1 hidden md:inline-flex items-center rounded border border-border bg-surface px-1 py-0.5 text-[10px] font-medium text-content-muted">
            Ctrl+K
          </kbd>
        </button>

        <IconButton
          variant="secondary"
          size="sm"
          className="sm:hidden"
          aria-label="Open quick catalog search"
          onClick={() => setCommandSearchOpen(true)}
          icon={<Search className="h-4 w-4" strokeWidth={1.75} />}
        />

        <DropdownMenu>
          <Tooltip content={`Theme: ${theme}`} side="bottom">
            <DropdownMenuTrigger asChild>
              <IconButton
                variant="secondary"
                size="sm"
                aria-label={`Change theme (current: ${theme})`}
                icon={<ThemeIcon className="h-4 w-4" strokeWidth={1.75} />}
              />
            </DropdownMenuTrigger>
          </Tooltip>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = theme === opt.value;
              return (
                <DropdownMenuItem
                  key={opt.value}
                  onSelect={() => setTheme(opt.value)}
                  icon={<Icon className="h-4 w-4" strokeWidth={1.75} />}
                  className={isSelected ? "bg-surface-subtle font-medium" : undefined}
                >
                  <span className="flex items-center justify-between w-full gap-2">
                    <span>{opt.label}</span>
                    {isSelected ? (
                      <span className="text-[11px] text-accent font-medium">
                        Active
                      </span>
                    ) : null}
                  </span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
