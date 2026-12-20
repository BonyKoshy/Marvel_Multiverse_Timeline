import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { Outlet } from "react-router-dom";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { CommandSearch } from "@/components/drawers/CommandSearch";
import { DetailDrawer } from "@/components/drawers/DetailDrawer";
import { cn } from "@/lib/cn";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const SIDEBAR_PREF_KEY = "marvel-tracker-sidebar-collapsed";

function getInitialCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(SIDEBAR_PREF_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {
    // Ignore storage access restrictions.
  }
  if (typeof window !== "undefined") {
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  }
  return false;
}

export function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    getInitialCollapsed(),
  );
  const {
    totalCount,
    completedCount,
    storageAvailable,
    error,
    clearError,
    migrationReport,
    showMigrationBanner,
    dismissMigrationBanner,
  } = useCatalogData();

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_PREF_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage access restrictions.
    }
  }, [sidebarCollapsed]);

  return (
    <div className="min-h-screen bg-canvas text-content-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        totalCatalogCount={totalCount}
        completedCount={completedCount}
      />

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding-left] duration-200 ease-out",
          sidebarCollapsed
            ? "md:pl-[var(--sidebar-collapsed-width)]"
            : "md:pl-[var(--sidebar-width)]",
        )}
      >
        <TopBar />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-[var(--content-max-width)] mx-auto px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-8 focus:outline-none space-y-4"
        >
          {!storageAvailable || error ? (
            <div
              role="alert"
              className="flex items-start justify-between gap-2.5 rounded-lg border border-status-upcomingBorder bg-status-upcomingBg px-4 py-3 text-sm text-status-upcomingText"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Storage Warning</p>
                  <p className="text-xs opacity-90">
                    {error ??
                      "Persistent browser storage is unavailable. Changes may not survive reload."}
                  </p>
                </div>
              </div>
              {storageAvailable && error ? (
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss storage warning"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-sm hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          {showMigrationBanner && migrationReport ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start justify-between gap-3 rounded-lg border border-status-completeBorder bg-status-completeBg px-4 py-3 text-sm text-status-completeText"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">
                    Legacy watch progress migrated ({migrationReport.migratedCount} of{" "}
                    {migrationReport.totalLegacyKeys} entries)
                  </p>
                  {migrationReport.unmappedLegacyKeys.length > 0 ? (
                    <p className="text-xs opacity-90">
                      {migrationReport.unmappedLegacyKeys.length} unrecognized title(s)
                      preserved safely in the migration report.
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={dismissMigrationBanner}
                aria-label="Dismiss migration notice"
                className="inline-flex h-7 w-7 items-center justify-center rounded-sm hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <Outlet />
        </main>
      </div>

      <BottomNav />
      <DetailDrawer />
      <CommandSearch />
    </div>
  );
}
