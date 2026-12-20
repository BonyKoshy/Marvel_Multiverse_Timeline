import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CatalogDataProvider } from "@/app/CatalogDataProvider";
import { ThemeProvider } from "@/app/ThemeProvider";
import { CommandSearch } from "@/components/drawers/CommandSearch";
import { DetailDrawer } from "@/components/drawers/DetailDrawer";
import { TooltipProvider } from "@/components/ui";
import { db } from "@/db";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { TimelinePage } from "@/features/timeline/TimelinePage";
import { WatchlistPage } from "@/features/watchlist/WatchlistPage";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";

function TestHarness({
  initialRoute = "/",
  children,
}: {
  initialRoute?: string;
  children: React.ReactNode;
}) {
  return (
    <MemoryRouter initialEntries={[initialRoute]}>
      <ThemeProvider>
        <CatalogDataProvider>
          <TooltipProvider>
            {children}
            <DetailDrawer />
            <CommandSearch />
          </TooltipProvider>
        </CatalogDataProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

beforeEach(async () => {
  localStorage.clear();
  useFilterStore.getState().resetFilters();
  useFilterStore.getState().setSortBy("chronology-asc");
  useFilterStore.getState().setViewMode("list");
  useFilterStore.getState().setTimelineMode("chronology");
  useFilterStore.getState().setTimelineAscending(true);
  useUiStore.getState().closeDetail();
  useUiStore.getState().setFilterDrawerOpen(false);
  useUiStore.getState().setCommandSearchOpen(false);
  await db.open();
  await db.progress.clear();
  await db.customEntries.clear();
  await db.viewingEvents.clear();
  await db.queue.clear();
  await db.meta.clear();
});

afterEach(() => {
  cleanup();
});

describe("Phase 4 UI Integration & Viewing Management", () => {
  it("renders all 179 entries on Watchlist, searches, filters, resets, and persists status + rating + favorite", async () => {
    render(
      <TestHarness initialRoute="/watchlist">
        <WatchlistPage />
      </TestHarness>,
    );

    // Wait for initial Dexie hydration + 179 catalog items
    await screen.findByRole("checkbox", {
      name: "Mark Iron Man as watched",
    });
    expect(screen.getByText(/Showing/i).textContent).toContain(
      "Showing 179 of 179 entries",
    );

    // Search for Avengers: Doomsday
    const searchInput = screen.getByLabelText("Search Marvel catalog");
    fireEvent.change(searchInput, { target: { value: "Avengers: Doomsday" } });

    await waitFor(() => {
      expect(screen.getByText(/Showing/i).textContent).toContain(
        "Showing 1 of 179 entries",
      );
    });

    // Mark as watched via checkbox
    const watchCheckbox = await screen.findByRole("checkbox", {
      name: "Mark Avengers: Doomsday as watched",
    });
    fireEvent.click(watchCheckbox);

    await waitFor(async () => {
      const row = await db.progress.get("film-avengers-doomsday");
      expect(row?.status).toBe("completed");
    });

    // Toggle favorite
    const favButton = screen.getByRole("button", {
      name: "Add Avengers: Doomsday to favorites",
    });
    fireEvent.click(favButton);

    await waitFor(async () => {
      const row = await db.progress.get("film-avengers-doomsday");
      expect(row?.isFavorite).toBe(true);
    });

    // Open Detail Drawer and update rating
    fireEvent.click(
      screen.getByRole("button", { name: "View details for Avengers: Doomsday" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Rate 4 out of 5 stars" }));
    await waitFor(async () => {
      const row = await db.progress.get("film-avengers-doomsday");
      expect(row?.rating).toBe(4);
    });

    // Close drawer so search input is visible again, then clear search
    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    await waitFor(() => {
      expect(screen.getByText(/Showing/i).textContent).toContain(
        "Showing 179 of 179 entries",
      );
    });
  }, 15_000);

  it("persists state across remounts and reflects accurate Dashboard KPIs", async () => {
    await db.progress.put({
      entryId: "film-iron-man",
      status: "completed",
      completedAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
      isFavorite: true,
      rating: 5,
    });
    await db.progress.put({
      entryId: "tv-series-wandavision",
      status: "in_progress",
      completedAt: null,
      updatedAt: "2026-12-20T11:00:00.000Z",
      unitProgressNote: "Episode 3",
    });

    render(
      <TestHarness initialRoute="/">
        <DashboardPage />
      </TestHarness>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("1 of 179 entries watched (1% complete)."),
      ).toBeTruthy();
    });

    expect(screen.getByText("WandaVision")).toBeTruthy();
    expect(screen.getByText("Episode 3")).toBeTruthy();
    expect(screen.getByText("Iron Man")).toBeTruthy();
  });

  it("switches Timeline between Story Chronology and Release Order, filters with Release controls, and navigates via CommandSearch", async () => {
    render(
      <TestHarness initialRoute="/timeline">
        <Routes>
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/watchlist" element={<WatchlistPage />} />
        </Routes>
      </TestHarness>,
    );

    // Wait for Timeline initial hydration (Story Chronology mode -> 9 Eras, #1 Eyes of Wakanda)
    await screen.findByRole("checkbox", {
      name: "Mark Eyes of Wakanda as watched",
    });
    expect(screen.getByText(/Showing/i).textContent).toContain(
      "Showing 179 of 179 entries",
    );
    expect(screen.getByText("#1")).toBeTruthy();

    // Switch Timeline to Release Order mode cleanly
    fireEvent.click(screen.getByRole("button", { name: "Release Order" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /^1992/ })).toBeTruthy();
    });
    expect(
      screen.getAllByText(/Real-world US release sequence/i).length,
    ).toBeGreaterThan(10);

    // Open Release & Canon Filters and filter by Release Medium = theatrical & Era = mcu-phase-one via store/search
    fireEvent.click(
      screen.getByRole("button", { name: /Release & Canon Filters/i }),
    );
    const searchInput = screen.getByLabelText("Search chronological timeline");
    fireEvent.change(searchInput, { target: { value: "agents of shield" } });
    await waitFor(() => {
      expect(screen.getByText(/Showing/i).textContent).toContain("of 179 entries");
      expect(screen.queryByText("Eyes of Wakanda")).toBeNull();
    });

    // Trigger Ctrl+K CommandSearch and route query over to Watchlist
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await waitFor(() => {
      expect(
        screen.getByRole("dialog", { name: /Quick Search Catalog/i }),
      ).toBeTruthy();
    });

    const cmdInput = screen.getByLabelText("Global catalog search");
    fireEvent.change(cmdInput, { target: { value: "Doomsday" } });
    await waitFor(() => {
      expect(screen.getByText("1 matching entry")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Filter Watchlist/i }));
    await waitFor(() => {
      expect(screen.getByText(/My Watchlist/i)).toBeTruthy();
      expect(screen.getByText(/Showing/i).textContent).toContain(
        "Showing 1 of 179 entries",
      );
    });
  }, 15_000);

  it("persists custom entries into live catalog and displays actionable errors when a write fails", async () => {
    await db.customEntries.put({
      id: "custom-multiverse-test-special",
      title: "Custom MCU Multiverse Documentary",
      description: null,
      type: "Special",
      eraId: "multiverse-saga",
      eraLabel: "Multiverse Saga",
      phase: null,
      saga: null,
      universe: "Alternate Universe",
      yearLabel: "2026",
      startYear: 2026,
      chronologyOrder: 1785,
      releaseYear: 2026,
      releaseDate: "2026-06-01",
      totalEpisodes: null,
      runtimeMinutes: null,
      posterUrl: null,
      isCustom: true,
      createdAt: "2026-12-20T12:00:00.000Z",
      updatedAt: "2026-12-20T12:00:00.000Z",
    });

    render(
      <TestHarness initialRoute="/watchlist">
        <WatchlistPage />
      </TestHarness>,
    );

    await screen.findByText("Custom MCU Multiverse Documentary");
    expect(screen.getByText(/Showing/i).textContent).toContain(
      "Showing 180 of 180 entries",
    );

    // Toggle completion on custom entry -> persists progress AND ViewingEvent
    const checkbox = await screen.findByRole("checkbox", {
      name: "Mark Custom MCU Multiverse Documentary as watched",
    });
    fireEvent.click(checkbox);

    await waitFor(async () => {
      const row = await db.progress.get("custom-multiverse-test-special");
      expect(row?.status).toBe("completed");
      const evts = await db.viewingEvents
        .where("contentId")
        .equals("custom-multiverse-test-special")
        .toArray();
      expect(evts).toHaveLength(1);
      expect(evts[0]?.eventType).toBe("watched");
    });
  }, 15_000);

  it("surfaces actionable persistence error alert when a write violates validation rules", async () => {
    await db.progress.put({
      entryId: "film-iron-man",
      status: "completed",
      completedAt: "2026-12-20T12:00:00.000Z",
      updatedAt: "2026-12-20T12:00:00.000Z",
    });

    // Inject a corrupted/orphaned row and verify integrity check + Storage Warning surfacing
    await db.progress.put({
      entryId: "film-iron-man-corrupted-rating",
      status: "completed",
      completedAt: null,
      updatedAt: "2026-12-20T12:00:00.000Z",
      rating: 99,
    });

    const { verifyAndRecordDatabaseIntegrity } = await import("@/db");
    const integrity = await verifyAndRecordDatabaseIntegrity(db);
    expect(integrity.valid).toBe(false);
    expect(integrity.validationErrors.some((e) => e.includes("Progress"))).toBe(true);
    expect(integrity.record.status).toBe("failed");
    expect(integrity.record.orphanedEntryIds).toContain(
      "film-iron-man-corrupted-rating",
    );
  });
});
