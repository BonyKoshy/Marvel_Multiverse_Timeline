import type { EraDefinition, EraId } from "@/types/catalog";

export const CANONICAL_ERAS: readonly EraDefinition[] = [
  { id: "ancient", label: "Ancient", order: 0 },
  { id: "wwii", label: "WWII", order: 1 },
  { id: "foundations", label: "Foundations", order: 2 },
  { id: "1990s", label: "1990s", order: 3 },
  { id: "pre-mcu-legacy", label: "Pre-MCU Legacy", order: 4 },
  { id: "mcu-phase-one", label: "MCU Phase One", order: 5 },
  { id: "mcu-phase-two", label: "MCU Phase Two", order: 6 },
  { id: "mcu-phase-three", label: "MCU Phase Three", order: 7 },
  { id: "multiverse-saga", label: "Multiverse Saga", order: 8 },
] as const;

export const ERA_BY_ID: ReadonlyMap<EraId, EraDefinition> = new Map(
  CANONICAL_ERAS.map((era) => [era.id, era]),
);

export const ERA_ID_BY_LABEL: ReadonlyMap<string, EraId> = new Map(
  CANONICAL_ERAS.map((era) => [era.label, era.id]),
);
