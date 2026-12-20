import type { ReactNode } from "react";
import {
  BookOpen,
  Clock,
  Film,
  MonitorPlay,
  Play,
  Sparkles,
  Star,
  Sun,
  Tv,
} from "lucide-react";
import type { BadgeTone } from "@/components/ui";
import type { MediaFormat } from "@/types/catalog";

export interface FormatVisualMeta {
  tone: BadgeTone;
  renderIcon: (className?: string) => ReactNode;
}

export const FORMAT_VISUAL_META: Record<MediaFormat, FormatVisualMeta> = {
  Film: {
    tone: "neutral",
    renderIcon: (cls = "h-3 w-3") => (
      <Film className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  "TV Series": {
    tone: "blue",
    renderIcon: (cls = "h-3 w-3") => (
      <Tv className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  "Animated Series": {
    tone: "violet",
    renderIcon: (cls = "h-3 w-3") => (
      <Sparkles className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  "Animated Film": {
    tone: "violet",
    renderIcon: (cls = "h-3 w-3") => (
      <Play className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  "Animated Short": {
    tone: "violet",
    renderIcon: (cls = "h-3 w-3") => (
      <Sun className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  Short: {
    tone: "teal",
    renderIcon: (cls = "h-3 w-3") => (
      <Clock className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  Special: {
    tone: "amber",
    renderIcon: (cls = "h-3 w-3") => (
      <Star className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  Digital: {
    tone: "cyan",
    renderIcon: (cls = "h-3 w-3") => (
      <MonitorPlay className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
  Comic: {
    tone: "rose",
    renderIcon: (cls = "h-3 w-3") => (
      <BookOpen className={cls} strokeWidth={1.75} aria-hidden="true" />
    ),
  },
};

export const ALL_MEDIA_FORMATS: readonly MediaFormat[] = [
  "Film",
  "TV Series",
  "Animated Series",
  "Animated Film",
  "Animated Short",
  "Short",
  "Special",
  "Digital",
  "Comic",
];
