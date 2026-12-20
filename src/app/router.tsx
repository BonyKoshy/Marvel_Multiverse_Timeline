import { Suspense, lazy } from "react";
import { BarChart3, Settings } from "lucide-react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout";
import { SkeletonRow } from "@/components/ui";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { WatchlistPage } from "@/features/watchlist/WatchlistPage";

const TimelinePage = lazy(() =>
  import("@/features/timeline/TimelinePage").then((m) => ({
    default: m.TimelinePage,
  })),
);
const ExplorePage = lazy(() =>
  import("@/features/explore/ExplorePage").then((m) => ({
    default: m.ExplorePage,
  })),
);
const FoundationStubPage = lazy(() =>
  import("@/features/foundation/FoundationStubPage").then((m) => ({
    default: m.FoundationStubPage,
  })),
);

function RouteFallback() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading view">
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="watchlist" element={<WatchlistPage />} />
          <Route
            path="timeline"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TimelinePage />
              </Suspense>
            }
          />
          <Route
            path="explore"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ExplorePage />
              </Suspense>
            }
          />
          <Route
            path="statistics"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FoundationStubPage
                  title="Viewing Statistics"
                  description="Completion metrics, era breakdowns, and media format analytics."
                  phaseNote="Advanced analytics visualizations are planned in a future Statistics UI release. Current completion metrics are live on the Dashboard."
                  icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />}
                  skeletonMode="cards"
                />
              </Suspense>
            }
          />
          <Route
            path="settings"
            element={
              <Suspense fallback={<RouteFallback />}>
                <FoundationStubPage
                  title="Settings"
                  description="Theme preferences, JSON backup export/import, and dataset management."
                  phaseNote="A dedicated Settings UI is planned in a future release. Theme switching is available in the top bar, and versioned backup/migration APIs are active under Dexie v2."
                  icon={<Settings className="h-5 w-5" strokeWidth={1.75} />}
                  skeletonMode="cards"
                />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
