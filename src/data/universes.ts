import type { UniverseDefinition, UniverseGroup } from "@/types/catalog";

export const UNIVERSE_DEFINITIONS: readonly UniverseDefinition[] = [
  { id: "Earth-616", label: "Earth-616", group: "sacred-timeline" },
  { id: "Earth-616 Divergent", label: "Earth-616 Divergent", group: "divergent" },
  { id: "Earth-10005", label: "Earth-10005", group: "alternate-reality" },
  { id: "Earth-688B", label: "Earth-688B", group: "alternate-reality" },
  { id: "Earth-TRN414", label: "Earth-TRN414", group: "alternate-reality" },
  { id: "Earth-26320", label: "Earth-26320", group: "alternate-reality" },
  { id: "Earth-96283", label: "Earth-96283", group: "alternate-reality" },
  { id: "Earth-828", label: "Earth-828", group: "alternate-reality" },
  { id: "Earth-92131", label: "Earth-92131", group: "alternate-reality" },
  { id: "Earth-701306", label: "Earth-701306", group: "alternate-reality" },
  { id: "Earth-121698", label: "Earth-121698", group: "alternate-reality" },
  { id: "Earth-121347", label: "Earth-121347", group: "alternate-reality" },
  { id: "Earth-120703", label: "Earth-120703", group: "alternate-reality" },
  { id: "Earth-1610B", label: "Earth-1610B", group: "alternate-reality" },
  { id: "Earth-400083", label: "Earth-400083", group: "alternate-reality" },
  { id: "Earth-58627", label: "Earth-58627", group: "alternate-reality" },
  { id: "Earth-700974", label: "Earth-700974", group: "alternate-reality" },
  { id: "Earth-TRN554", label: "Earth-TRN554", group: "alternate-reality" },
  { id: "Earth-17315", label: "Earth-17315", group: "alternate-reality" },
  { id: "Earth-616/688B", label: "Earth-616/688B", group: "multiverse" },
  { id: "Alternate Universe", label: "Alternate Universe", group: "multiverse" },
  { id: "Multiverse", label: "Multiverse", group: "multiverse" },
  { id: "TVA", label: "TVA", group: "multiverse" },
] as const;

export const UNIVERSE_GROUP_LABELS: Record<UniverseGroup, string> = {
  "sacred-timeline": "Sacred Timeline",
  divergent: "Divergent Timelines",
  "alternate-reality": "Alternate Realities",
  multiverse: "Multiverse & Cross-Reality",
};

export const UNIVERSE_BY_ID: ReadonlyMap<string, UniverseDefinition> = new Map(
  UNIVERSE_DEFINITIONS.map((u) => [u.id, u]),
);
