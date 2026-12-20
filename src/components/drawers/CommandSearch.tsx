import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Clock, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { FORMAT_VISUAL_META } from "@/components/cards/formatMeta";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  SearchInput,
} from "@/components/ui";
import {
  getChronologicalPositionMap,
  getEffectiveReleaseStatus,
  matchesSearchQuery,
} from "@/domain/selectors";
import { cn } from "@/lib/cn";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";

export function CommandSearch() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const { catalog, progressMap, preferences } = useCatalogData();

  const open = useUiStore((s) => s.commandSearchOpen);
  const setOpen = useUiStore((s) => s.setCommandSearchOpen);
  const openDetail = useUiStore((s) => s.openDetail);

  const sharedSearch = useFilterStore((s) => s.search);
  const setSharedSearch = useFilterStore((s) => s.setSearch);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // Sync global shortcut Cmd/Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, setOpen]);

  // Seed query from shared search when dialog opens
  useEffect(() => {
    if (open) {
      setQuery(sharedSearch);
      setActiveIndex(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open, sharedSearch]);

  const positionMap = useMemo(
    () => getChronologicalPositionMap(catalog),
    [catalog],
  );

  const allMatches = useMemo(() => {
    const visible = preferences.showSpeculativeEntries
      ? catalog
      : catalog.filter(
          (entry) => getEffectiveReleaseStatus(entry) !== "speculative",
        );

    if (!query.trim()) {
      return visible.slice(0, 6);
    }
    return visible.filter((entry) => matchesSearchQuery(entry, query));
  }, [catalog, query, preferences.showSpeculativeEntries]);

  const displayedMatches = useMemo(() => allMatches.slice(0, 8), [allMatches]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelectEntry = (entryId: string) => {
    setOpen(false);
    openDetail(entryId);
  };

  const handleApplyToRoute = (route: "/watchlist" | "/timeline") => {
    setSharedSearch(query.trim());
    setOpen(false);
    navigate(route);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title="Quick Search Catalog"
        description="Find any Marvel film, series, comic, era, universe, or release year."
        className="max-w-[560px]"
      >
        <div className="space-y-3">
          <SearchInput
            ref={inputRef}
            value={query}
            onValueChange={setQuery}
            placeholder="Search titles, universes, years, formats..."
            aria-label="Global catalog search"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  displayedMatches.length > 0
                    ? (prev + 1) % displayedMatches.length
                    : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  displayedMatches.length > 0
                    ? (prev - 1 + displayedMatches.length) %
                      displayedMatches.length
                    : 0,
                );
              } else if (e.key === "Enter" && displayedMatches[activeIndex]) {
                e.preventDefault();
                handleSelectEntry(displayedMatches[activeIndex].id);
              }
            }}
          />

          <div className="flex items-center justify-between text-xs text-content-muted px-0.5">
            <span>
              {query.trim()
                ? `${allMatches.length} matching ${allMatches.length === 1 ? "entry" : "entries"}`
                : "Suggested starting chronology"}
            </span>
            <span className="hidden sm:inline">Enter opens details · Esc closes</span>
          </div>

          {displayedMatches.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-surface/50 px-4 py-8 text-center">
              <Search className="h-5 w-5 mx-auto mb-2 text-content-muted" />
              <p className="text-sm font-medium text-content-primary">
                No catalog matches found
              </p>
              <p className="text-xs text-content-secondary mt-1">
                Try fewer keywords or clear punctuation/year filters.
              </p>
            </div>
          ) : (
            <ul
              role="listbox"
              aria-label="Quick search results"
              className="max-h-[320px] overflow-y-auto divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface"
            >
              {displayedMatches.map((entry, idx) => {
                const progress = progressMap.get(entry.id);
                const status = progress?.status ?? "not_started";
                const meta = FORMAT_VISUAL_META[entry.type];
                const pos = positionMap.get(entry.id);

                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === activeIndex}
                      onClick={() => handleSelectEntry(entry.id)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={cn(
                        "w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 transition-colors",
                        idx === activeIndex
                          ? "bg-surface-subtle"
                          : "hover:bg-surface-subtle/60",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {status === "completed" ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-status-completeText shrink-0"
                              aria-label="Watched"
                            />
                          ) : status === "in_progress" ? (
                            <Clock
                              className="h-3.5 w-3.5 text-status-progressText shrink-0"
                              aria-label="In progress"
                            />
                          ) : null}
                          <span className="text-sm font-medium text-content-primary truncate">
                            {entry.title}
                          </span>
                          {pos !== undefined ? (
                            <span className="text-[11px] text-content-muted tabular-nums">
                              #{pos}
                            </span>
                          ) : (
                            <span className="text-[11px] text-status-announcedText">
                              Unclassified
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-content-muted truncate mt-0.5 tabular-nums">
                          {entry.eraLabel} · {entry.yearLabel}
                          {entry.releaseYear ? ` · Rel. ${entry.releaseYear}` : ""} ·{" "}
                          {entry.universe}
                        </p>
                      </div>

                      <Badge tone={meta.tone} className="shrink-0">
                        {entry.type}
                      </Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-subtle">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleApplyToRoute("/timeline")}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              View in Timeline
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleApplyToRoute("/watchlist")}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Filter Watchlist
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
