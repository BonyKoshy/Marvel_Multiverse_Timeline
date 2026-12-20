import { useMemo, useState } from "react";
import { ArrowRight, Globe, Layers, Sparkles, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { ALL_MEDIA_FORMATS, FORMAT_VISUAL_META } from "@/components/cards/formatMeta";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  ProgressBar,
  SearchInput,
} from "@/components/ui";
import { CANONICAL_ERAS } from "@/data/eras";
import {
  UNIVERSE_DEFINITIONS,
  UNIVERSE_GROUP_LABELS,
} from "@/data/universes";
import {
  filterCatalogEntries,
  DEFAULT_CATALOG_FILTERS,
  getEntryWatchStatus,
} from "@/domain/selectors";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type { EraId, MediaFormat, UniverseGroup } from "@/types/catalog";

export function ExplorePage() {
  const navigate = useNavigate();
  const applyPreset = useFilterStore((s) => s.applyPreset);
  const openDetail = useUiStore((s) => s.openDetail);
  const { catalog, progressMap, preferences } = useCatalogData();

  const [quickQuery, setQuickQuery] = useState("");

  const quickMatches = useMemo(() => {
    if (!quickQuery.trim()) return [];
    return filterCatalogEntries(
      catalog,
      progressMap,
      { ...DEFAULT_CATALOG_FILTERS, search: quickQuery },
      { showSpeculativeEntries: preferences.showSpeculativeEntries },
    ).slice(0, 6);
  }, [catalog, progressMap, quickQuery, preferences.showSpeculativeEntries]);

  const eraStats = useMemo(() => {
    return CANONICAL_ERAS.map((era) => {
      const items = catalog.filter((e) => e.eraId === era.id);
      const completed = items.filter(
        (e) => getEntryWatchStatus(e.id, progressMap) === "completed",
      ).length;
      return { era, total: items.length, completed };
    });
  }, [catalog, progressMap]);

  const formatStats = useMemo(() => {
    return ALL_MEDIA_FORMATS.map((format) => {
      const items = catalog.filter((e) => e.type === format);
      const completed = items.filter(
        (e) => getEntryWatchStatus(e.id, progressMap) === "completed",
      ).length;
      return { format, total: items.length, completed };
    });
  }, [catalog, progressMap]);

  const universeGroups = useMemo(() => {
    const counts = new Map<string, { total: number; completed: number }>();
    for (const entry of catalog) {
      const cur = counts.get(entry.universe) ?? { total: 0, completed: 0 };
      cur.total++;
      if (getEntryWatchStatus(entry.id, progressMap) === "completed") {
        cur.completed++;
      }
      counts.set(entry.universe, cur);
    }

    const groups: Record<
      UniverseGroup,
      { id: string; label: string; total: number; completed: number }[]
    > = {
      "sacred-timeline": [],
      divergent: [],
      "alternate-reality": [],
      multiverse: [],
    };

    for (const u of UNIVERSE_DEFINITIONS) {
      const stats = counts.get(u.id) ?? { total: 0, completed: 0 };
      groups[u.group].push({ ...u, ...stats });
    }
    return groups;
  }, [catalog, progressMap]);

  const jumpToWatchlist = (preset: Parameters<typeof applyPreset>[0]) => {
    applyPreset(preset);
    navigate("/watchlist");
  };

  const quickCollections: {
    label: string;
    description: string;
    count: number;
    preset: Parameters<typeof applyPreset>[0];
  }[] = [
    {
      label: "Feature Films",
      description: "Theatrical live-action & MCU movies",
      count: catalog.filter((e) => e.type === "Film").length,
      preset: { selectedTypes: ["Film"] },
    },
    {
      label: "Live-Action Series",
      description: "Disney+, ABC, Netflix, and Hulu seasons",
      count: catalog.filter((e) => e.type === "TV Series").length,
      preset: { selectedTypes: ["TV Series"] },
    },
    {
      label: "Animated Canon",
      description: "Animated series, films, and shorts",
      count: catalog.filter((e) => e.type.startsWith("Animated")).length,
      preset: {
        selectedTypes: [
          "Animated Series",
          "Animated Film",
          "Animated Short",
        ],
      },
    },
    {
      label: "Shorts & Specials",
      description: "One-Shots & Special Presentations",
      count: catalog.filter(
        (e) => e.type === "Short" || e.type === "Special",
      ).length,
      preset: { selectedTypes: ["Short", "Special"] },
    },
    {
      label: "Tie-In Comics",
      description: "Official prelude and canon comic issues",
      count: catalog.filter((e) => e.type === "Comic").length,
      preset: { selectedTypes: ["Comic"] },
    },
    {
      label: "Favorites",
      description: "Titles you starred across realities",
      count: catalog.filter(
        (e) => progressMap.get(e.id)?.isFavorite === true,
      ).length,
      preset: { favoritesOnly: true },
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Explore Canon"
        description="Discover Marvel content by collection, era, media format, or reality sector."
      />

      {/* Instant Discovery Search */}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1">
              <SearchInput
                value={quickQuery}
                onValueChange={setQuickQuery}
                placeholder="Jump directly to any title, universe (e.g. Earth-10005), or era..."
                aria-label="Instant canon search"
              />
            </div>
            {quickQuery.trim() ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => jumpToWatchlist({ search: quickQuery.trim() })}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                Open in Watchlist
              </Button>
            ) : null}
          </div>

          {quickQuery.trim() ? (
            quickMatches.length > 0 ? (
              <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
                {quickMatches.map((entry) => {
                  const meta = FORMAT_VISUAL_META[entry.type];
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => openDetail(entry.id)}
                        className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-surface-subtle transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-content-primary truncate">
                            {entry.title}
                          </p>
                          <p className="text-xs text-content-muted">
                            {entry.yearLabel} · {entry.universe} · {entry.eraLabel}
                          </p>
                        </div>
                        <Badge tone={meta.tone} icon={meta.renderIcon()}>
                          {entry.type}
                        </Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-content-muted py-1">
                No entries matching "{quickQuery.trim()}".
              </p>
            )
          ) : null}
        </CardContent>
      </Card>

      {/* Quick Collections */}
      <section className="space-y-3" aria-labelledby="explore-collections">
        <h2
          id="explore-collections"
          className="text-section-title text-content-primary flex items-center gap-2"
        >
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Quick Collections</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickCollections.map((col) => (
            <button
              key={col.label}
              type="button"
              onClick={() => jumpToWatchlist(col.preset)}
              className="rounded-lg border border-border-subtle bg-surface p-4 text-left shadow-card transition-colors hover:border-border hover:bg-surface-subtle/50 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-content-primary">
                  {col.label}
                </p>
                <p className="text-xs text-content-secondary">{col.description}</p>
              </div>
              <span className="tabular-nums rounded-sm bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-content-primary shrink-0">
                {col.count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Browse by Era */}
      <section className="space-y-3" aria-labelledby="explore-eras">
        <h2
          id="explore-eras"
          className="text-section-title text-content-primary flex items-center gap-2"
        >
          <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Browse by Era</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {eraStats.map(({ era, total, completed }) => (
            <button
              key={era.id}
              type="button"
              onClick={() => jumpToWatchlist({ eraId: era.id as EraId })}
              className="rounded-lg border border-border-subtle bg-surface p-4 text-left shadow-card transition-colors hover:border-border hover:bg-surface-subtle/50 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-content-primary">
                  {era.label}
                </span>
                <span className="tabular-nums text-xs text-content-muted">
                  {completed} / {total}
                </span>
              </div>
              <ProgressBar
                size="sm"
                value={completed}
                max={total}
                ariaLabel={`${era.label} watched progress`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Browse by Media Format */}
      <section className="space-y-3" aria-labelledby="explore-formats">
        <h2
          id="explore-formats"
          className="text-section-title text-content-primary flex items-center gap-2"
        >
          <Star className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Browse by Media Format</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {formatStats.map(({ format, total, completed }) => {
            const meta = FORMAT_VISUAL_META[format];
            return (
              <button
                key={format}
                type="button"
                onClick={() =>
                  jumpToWatchlist({ selectedTypes: [format as MediaFormat] })
                }
                className="rounded-lg border border-border-subtle bg-surface p-3.5 text-left shadow-card transition-colors hover:border-border hover:bg-surface-subtle/50 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={meta.tone} icon={meta.renderIcon()}>
                    {format}
                  </Badge>
                  <span className="tabular-nums text-xs text-content-muted">
                    {completed} / {total}
                  </span>
                </div>
                <ProgressBar
                  size="sm"
                  value={completed}
                  max={total}
                  ariaLabel={`${format} completion`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Browse by Universe */}
      <section className="space-y-4" aria-labelledby="explore-universes">
        <h2
          id="explore-universes"
          className="text-section-title text-content-primary flex items-center gap-2"
        >
          <Globe className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Browse by Universe Sector (23 Realities)</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(Object.keys(universeGroups) as UniverseGroup[]).map((groupKey) => {
            const items = universeGroups[groupKey];
            return (
              <Card key={groupKey}>
                <CardHeader>
                  <CardTitle>{UNIVERSE_GROUP_LABELS[groupKey]}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {items.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => jumpToWatchlist({ universe: u.id })}
                      className="inline-flex items-center gap-2 rounded-md border border-border-subtle bg-surface-subtle/50 px-2.5 py-1.5 text-xs font-medium text-content-primary hover:border-border hover:bg-surface-subtle transition-colors"
                    >
                      <span>{u.label}</span>
                      <span className="tabular-nums text-content-muted">
                        {u.completed}/{u.total}
                      </span>
                    </button>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
