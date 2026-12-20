import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { IconButton, NavigationItem, ProgressBar } from "@/components/ui";
import { cn } from "@/lib/cn";
import { NAV_ITEMS } from "./navigationConfig";

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  totalCatalogCount?: number;
  completedCount?: number;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  totalCatalogCount,
  completedCount,
}: SidebarProps) {
  const primaryItems = NAV_ITEMS.filter((item) => item.section === "primary");
  const secondaryItems = NAV_ITEMS.filter(
    (item) => item.section === "secondary",
  );
  const footerItems = NAV_ITEMS.filter((item) => item.section === "footer");

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={cn(
        "hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-30",
        "border-r border-border-subtle bg-surface transition-[width] duration-200 ease-out",
        collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
      )}
    >
      {/* Brand Row */}
      <div
        className={cn(
          "flex h-14 items-center border-b border-border-subtle shrink-0",
          collapsed ? "justify-center px-2" : "justify-between px-4",
        )}
      >
        {!collapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-foreground shrink-0"
            >
              <Layers className="h-4 w-4" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-content-primary truncate leading-tight">
                Marvel Tracker
              </p>
              <p className="text-[11px] text-content-muted truncate">
                Chronological Watchlist
              </p>
            </div>
          </div>
        ) : null}

        <IconButton
          size="sm"
          variant="ghost"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          icon={
            collapsed ? (
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            )
          }
        />
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div className="space-y-1">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavigationItem
                key={item.to}
                to={item.to}
                end={item.end}
                label={item.label}
                collapsed={collapsed}
                count={
                  item.to === "/watchlist" && typeof totalCatalogCount === "number"
                    ? totalCatalogCount
                    : undefined
                }
                icon={<Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              />
            );
          })}
        </div>

        <div className="space-y-1 pt-3 border-t border-border-subtle">
          {secondaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavigationItem
                key={item.to}
                to={item.to}
                label={item.label}
                collapsed={collapsed}
                icon={<Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              />
            );
          })}
        </div>
      </nav>

      {/* Bottom Progress Slot & Settings */}
      <div className="border-t border-border-subtle p-2.5 space-y-2 shrink-0">
        {!collapsed ? (
          <div className="rounded-md border border-border-subtle bg-surface-subtle/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-content-secondary">
                Watch Progress
              </span>
              <span className="tabular-nums text-content-muted">
                {typeof completedCount === "number" &&
                typeof totalCatalogCount === "number"
                  ? `${completedCount} / ${totalCatalogCount}`
                  : "Phase 3"}
              </span>
            </div>
            <ProgressBar
              size="sm"
              value={completedCount ?? 0}
              max={totalCatalogCount ?? 100}
              ariaLabel="Overall watch progress"
            />
          </div>
        ) : null}

        {footerItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavigationItem
              key={item.to}
              to={item.to}
              label={item.label}
              collapsed={collapsed}
              icon={<Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            />
          );
        })}
      </div>
    </aside>
  );
}
