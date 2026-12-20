import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Globe,
  Layers,
  Star,
} from "lucide-react";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { FORMAT_VISUAL_META } from "@/components/cards/formatMeta";
import {
  Badge,
  Button,
  Drawer,
  Input,
  StatusBadge,
  showActionToast,
} from "@/components/ui";
import {
  getChronologicalPositionMap,
  getEffectiveReleaseStatus,
  isChronologicallyClassified,
  isEpisodicFormat,
} from "@/domain/selectors";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/store/useUiStore";
import type { WatchStatus } from "@/types/progress";

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function getSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function DetailDrawer() {
  const detailEntryId = useUiStore((s) => s.detailEntryId);
  const openDetail = useUiStore((s) => s.openDetail);
  const closeDetail = useUiStore((s) => s.closeDetail);

  const {
    catalog,
    catalogById,
    progressMap,
    queue,
    setEntryStatus,
    updateEpisodes,
    setEntryRating,
    toggleEntryFavorite,
    setEntryNotes,
    setEntryWatchDate,
    pinToQueue,
    unpinFromQueue,
  } = useCatalogData();

  const entry = detailEntryId ? catalogById.get(detailEntryId) : undefined;
  const progress = detailEntryId ? progressMap.get(detailEntryId) : undefined;
  const isPinned = detailEntryId
    ? queue.some((q) => q.entryId === detailEntryId)
    : false;

  const [notesDraft, setNotesDraft] = useState("");
  const [unitNoteDraft, setUnitNoteDraft] = useState("");
  const [watchDateDraft, setWatchDateDraft] = useState("");

  useEffect(() => {
    setNotesDraft(progress?.notes ?? "");
    setUnitNoteDraft(progress?.unitProgressNote ?? "");
    setWatchDateDraft(
      progress?.status === "completed"
        ? toDateInputValue(progress.completedAt)
        : "",
    );
  }, [detailEntryId, progress]);

  const positionMap = useMemo(
    () => getChronologicalPositionMap(catalog),
    [catalog],
  );
  const chronologyPosition = entry ? positionMap.get(entry.id) : undefined;
  const classifiedCount = positionMap.size;

  if (!entry) {
    return (
      <Drawer
        open={false}
        onOpenChange={(open) => {
          if (!open) closeDetail();
        }}
        title="Entry Details"
      >
        <div />
      </Drawer>
    );
  }

  const currentIndex = catalog.findIndex((c) => c.id === entry.id);
  const prevEntry = currentIndex > 0 ? catalog[currentIndex - 1] : undefined;
  const nextEntry =
    currentIndex >= 0 && currentIndex < catalog.length - 1
      ? catalog[currentIndex + 1]
      : undefined;

  const status: WatchStatus = progress?.status ?? "not_started";
  const rating = progress?.rating ?? null;
  const isFavorite = progress?.isFavorite === true;
  const episodic = isEpisodicFormat(entry.type);
  const formatMeta = FORMAT_VISUAL_META[entry.type];
  const releaseStatus = getEffectiveReleaseStatus(entry);

  const handleStatusChange = async (next: WatchStatus) => {
    const prev = status;
    const ok = await setEntryStatus(entry.id, next);
    if (!ok) return;
    showActionToast({
      message: `${entry.title}: ${
        next === "completed"
          ? "Completed"
          : next === "in_progress"
            ? "In Progress"
            : "Not Started"
      }`,
      onUndo: () => {
        void setEntryStatus(entry.id, prev);
      },
    });
  };

  const handleSaveNotes = async () => {
    const trimmed = notesDraft.trim();
    const normalized = trimmed.length > 0 ? trimmed : null;
    if ((progress?.notes ?? null) === normalized) return;
    const ok = await setEntryNotes(entry.id, normalized);
    if (!ok) return;
    showActionToast({ message: "Saved viewing notes" });
  };

  const handleSaveUnitNote = async () => {
    const trimmed = unitNoteDraft.trim();
    const normalized = trimmed.length > 0 ? trimmed : null;
    if ((progress?.unitProgressNote ?? null) === normalized) return;
    const ok = await updateEpisodes(entry.id, {
      unitProgressNote: normalized,
      status: status === "completed" ? "completed" : "in_progress",
    });
    if (!ok) return;
    showActionToast({ message: "Updated progress marker" });
  };

  const handleWatchDateChange = async (value: string) => {
    const prevDraft =
      progress?.status === "completed" ? toDateInputValue(progress.completedAt) : "";
    setWatchDateDraft(value);
    if (!value) {
      const ok = await setEntryWatchDate(entry.id, null);
      if (!ok) setWatchDateDraft(prevDraft);
      return;
    }
    const iso = `${value}T12:00:00.000Z`;
    const ok = await setEntryWatchDate(entry.id, iso);
    if (!ok) {
      setWatchDateDraft(prevDraft);
      return;
    }
    showActionToast({ message: "Updated watch date" });
  };

  const handlePinToggle = async () => {
    if (isPinned) {
      const ok = await unpinFromQueue(entry.id);
      if (!ok) return;
      showActionToast({ message: `Removed ${entry.title} from Up Next queue` });
    } else {
      const ok = await pinToQueue(entry.id);
      if (!ok) return;
      showActionToast({ message: `Pinned ${entry.title} to Up Next queue` });
    }
  };

  const statusButtons: { value: WatchStatus; label: string; icon: typeof Circle }[] = [
    { value: "not_started", label: "Not Started", icon: Circle },
    { value: "in_progress", label: "In Progress", icon: Clock },
    { value: "completed", label: "Completed", icon: CheckCircle2 },
  ];

  return (
    <Drawer
      open={Boolean(detailEntryId)}
      onOpenChange={(open) => {
        if (!open) closeDetail();
      }}
      title={entry.title}
      description={
        isChronologicallyClassified(entry) && chronologyPosition !== undefined
          ? `${entry.eraLabel} • Chronology #${chronologyPosition} of ${classifiedCount}`
          : `${entry.eraLabel} • Unclassified chronological placement`
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={!prevEntry}
            onClick={() => prevEntry && openDetail(prevEntry.id)}
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!nextEntry}
            onClick={() => nextEntry && openDetail(nextEntry.id)}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Next
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Badges + Quick Actions */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge tone={formatMeta.tone} icon={formatMeta.renderIcon()}>
              {entry.type}
            </Badge>
            <Badge
              tone="neutral"
              icon={<Globe className="h-3 w-3" strokeWidth={1.75} />}
            >
              {entry.universe}
            </Badge>
            {releaseStatus === "confirmed_upcoming" ? (
              <StatusBadge
                status="upcoming"
                label={entry.releaseDate ? `Announced ${entry.releaseDate}` : "Upcoming"}
              />
            ) : releaseStatus === "announced_tbd" ? (
              <StatusBadge
                status="announced"
                label={entry.releaseDate ? `Announced ${entry.releaseDate}` : "Date TBA"}
              />
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant={isFavorite ? "primary" : "secondary"}
              onClick={() => void toggleEntryFavorite(entry.id)}
              leftIcon={
                <Star
                  className={cn("h-3.5 w-3.5", isFavorite && "fill-current")}
                  strokeWidth={1.75}
                />
              }
            >
              {isFavorite ? "Favorited" : "Favorite"}
            </Button>

            <Button
              size="sm"
              variant={isPinned ? "primary" : "secondary"}
              onClick={() => void handlePinToggle()}
              leftIcon={
                <Bookmark
                  className={cn("h-3.5 w-3.5", isPinned && "fill-current")}
                  strokeWidth={1.75}
                />
              }
            >
              {isPinned ? "Pinned" : "Pin"}
            </Button>
          </div>
        </div>

        {/* Viewing Status */}
        <div className="space-y-2">
          <p className="text-label text-content-muted">Viewing Status</p>
          <div className="grid grid-cols-3 gap-2">
            {statusButtons.map((btn) => {
              const Icon = btn.icon;
              const active = status === btn.value;
              return (
                <Button
                  key={btn.value}
                  size="sm"
                  variant={active ? "primary" : "secondary"}
                  onClick={() => void handleStatusChange(btn.value)}
                  leftIcon={<Icon className="h-3.5 w-3.5" strokeWidth={1.75} />}
                >
                  {btn.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Episode / Unit Progress (Episodic Formats or In-Progress Entries) */}
        {episodic || status === "in_progress" ? (
          <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-subtle/50 p-3.5">
            <p className="text-label text-content-muted">Episode / Progress Marker</p>
            {entry.totalEpisodes ? (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>Episodes watched</span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={(progress?.episodesCompleted ?? 0) <= 0}
                    onClick={() =>
                      void updateEpisodes(entry.id, {
                        episodesCompleted: Math.max(
                          0,
                          (progress?.episodesCompleted ?? 0) - 1,
                        ),
                      })
                    }
                  >
                    -
                  </Button>
                  <span className="tabular-nums font-semibold">
                    {progress?.episodesCompleted ?? 0} / {entry.totalEpisodes}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={
                      (progress?.episodesCompleted ?? 0) >= entry.totalEpisodes
                    }
                    onClick={() =>
                      void updateEpisodes(entry.id, {
                        episodesCompleted: Math.min(
                          entry.totalEpisodes ?? 0,
                          (progress?.episodesCompleted ?? 0) + 1,
                        ),
                      })
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex items-end gap-2">
              <Input
                label="Current episode or milestone"
                placeholder="e.g., S1E4 or Halfway through"
                value={unitNoteDraft}
                onChange={(e) => setUnitNoteDraft(e.target.value)}
              />
              <Button
                size="md"
                variant="secondary"
                onClick={() => void handleSaveUnitNote()}
              >
                Save
              </Button>
            </div>
          </div>
        ) : null}

        {/* Watch Date (when completed) */}
        {status === "completed" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="detail-watch-date"
                className="text-xs font-medium text-content-secondary"
              >
                Watched Date
              </label>
              {progress?.completedAt === null ? (
                <span className="text-[11px] text-content-muted">
                  Undated (legacy migration)
                </span>
              ) : null}
            </div>
            <input
              id="detail-watch-date"
              type="date"
              value={watchDateDraft}
              onChange={(e) => void handleWatchDateChange(e.target.value)}
              className="w-full h-11 md:h-9 rounded-md border border-border bg-surface px-3 text-sm text-content-primary focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            />
          </div>
        ) : null}

        {/* Personal Rating */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-label text-content-muted">Personal Rating</p>
            {rating !== null ? (
              <button
                type="button"
                onClick={() => void setEntryRating(entry.id, null)}
                className="text-xs text-content-muted hover:text-content-primary"
              >
                Clear
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const selected = rating !== null && star <= rating;
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={rating === star}
                  onClick={() => void setEntryRating(entry.id, star)}
                  className={cn(
                    "inline-flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-md border transition-colors",
                    selected
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-500"
                      : "border-border-subtle bg-surface text-content-muted hover:border-border hover:text-content-primary",
                  )}
                >
                  <Star
                    className={cn("h-4 w-4", selected && "fill-current")}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
            <span className="ml-2 tabular-nums text-xs text-content-secondary">
              {rating !== null ? `${rating} / 5` : "Unrated"}
            </span>
          </div>
        </div>

        {/* Metadata Grid (Honest — Never Fabricated) */}
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <p className="text-label text-content-muted">Catalog Metadata</p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-border-subtle bg-surface-subtle/40 p-2.5">
              <dt className="text-content-muted flex items-center gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                In-Universe Timeframe
              </dt>
              <dd className="mt-1 font-medium text-content-primary tabular-nums">
                {entry.yearLabel}
              </dd>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-subtle/40 p-2.5">
              <dt className="text-content-muted flex items-center gap-1">
                <Layers className="h-3 w-3" aria-hidden="true" />
                Real-World Release
              </dt>
              <dd className="mt-1 font-medium text-content-primary tabular-nums">
                {entry.releaseDate ??
                  (entry.releaseYear ? String(entry.releaseYear) : "Not recorded")}
              </dd>
              {entry.releaseDateType || entry.verificationStatus ? (
                <p className="mt-0.5 text-[11px] text-content-muted">
                  {[
                    entry.releaseRegion,
                    entry.releaseType?.replace("_", " "),
                    entry.releaseDateType ? `${entry.releaseDateType} precision` : null,
                    entry.verificationStatus,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-subtle/40 p-2.5">
              <dt className="text-content-muted">Era</dt>
              <dd className="mt-1 font-medium text-content-primary">
                {entry.eraLabel}
              </dd>
            </div>

            <div className="rounded-md border border-border-subtle bg-surface-subtle/40 p-2.5">
              <dt className="text-content-muted">Chronological Slot</dt>
              <dd className="mt-1 font-medium text-content-primary tabular-nums">
                {isChronologicallyClassified(entry) && chronologyPosition !== undefined
                  ? `#${chronologyPosition} of ${classifiedCount}`
                  : "Unclassified placement"}
              </dd>
            </div>
          </dl>

          {entry.description ? (
            <p className="text-sm text-content-secondary leading-relaxed pt-1">
              {entry.description}
            </p>
          ) : (
            <p className="text-xs text-content-muted italic pt-1">
              Synopsis not recorded in local catalog.
            </p>
          )}

          {entry.researchNotes || entry.releaseDateSource ? (
            <div className="rounded-md border border-border-subtle bg-surface-subtle/30 p-3 space-y-1.5 text-xs">
              {entry.researchNotes ? (
                <p className="text-content-secondary leading-relaxed">
                  {entry.researchNotes}
                </p>
              ) : null}
              {entry.releaseDateSource ? (
                <p className="text-[11px] text-content-muted">
                  Source:{" "}
                  {getSafeExternalUrl(entry.sourceUrl) ? (
                    <a
                      href={getSafeExternalUrl(entry.sourceUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-accent"
                    >
                      {entry.releaseDateSource}
                    </a>
                  ) : (
                    entry.releaseDateSource
                  )}
                  {entry.secondarySource ? ` (${entry.secondarySource})` : ""}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Personal Notes */}
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="detail-notes"
              className="text-label text-content-muted"
            >
              Personal Notes
            </label>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleSaveNotes()}
            >
              Save Notes
            </Button>
          </div>
          <textarea
            id="detail-notes"
            rows={3}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={() => void handleSaveNotes()}
            placeholder="Write thoughts, favorite moments, or rewatch reminders..."
            className="w-full rounded-md border border-border bg-surface p-3 text-sm text-content-primary placeholder:text-content-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          />
        </div>
      </div>
    </Drawer>
  );
}
