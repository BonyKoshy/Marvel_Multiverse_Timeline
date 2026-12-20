import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const dataJsPath = path.join(rootDir, "data.js");
const entriesDir = path.join(rootDir, "src", "data", "entries");

const ERA_MAP = {
  Ancient: "ancient",
  WWII: "wwii",
  Foundations: "foundations",
  "1990s": "1990s",
  "Pre-MCU Legacy": "pre-mcu-legacy",
  "MCU Phase One": "mcu-phase-one",
  "MCU Phase Two": "mcu-phase-two",
  "MCU Phase Three": "mcu-phase-three",
  "Multiverse Saga": "multiverse-saga",
};

function generateEntryId(type, title) {
  return `${type}-${title}`
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const rawCode = fs.readFileSync(dataJsPath, "utf8");
const legacyEntries = new Function(`${rawCode}; return marvelData;`)();

const seenIds = new Set();
const converted = legacyEntries.map((item, idx) => {
  const eraId = ERA_MAP[item.era];
  if (!eraId) {
    throw new Error(`Unknown era "${item.era}" at index ${idx}`);
  }
  const id = generateEntryId(item.type, item.title);
  if (seenIds.has(id)) {
    throw new Error(`Duplicate generated id "${id}" at index ${idx}`);
  }
  seenIds.add(id);

  return {
    id,
    title: item.title,
    description: null,
    type: item.type,
    eraId,
    eraLabel: item.era,
    phase: null,
    saga: null,
    universe: item.universe,
    yearLabel: item.year,
    startYear: item.startYear,
    chronologyOrder: (idx + 1) * 10,
    releaseYear: null,
    releaseDate: null,
    totalEpisodes: null,
    runtimeMinutes: null,
    posterUrl: null,
  };
});

const GROUPS = [
  {
    file: "ancient-wwii.ts",
    exportName: "ANCIENT_WWII_ENTRIES",
    eras: new Set(["ancient", "wwii"]),
  },
  {
    file: "foundations-1990s.ts",
    exportName: "FOUNDATIONS_1990S_ENTRIES",
    eras: new Set(["foundations", "1990s"]),
  },
  {
    file: "pre-mcu-legacy.ts",
    exportName: "PRE_MCU_LEGACY_ENTRIES",
    eras: new Set(["pre-mcu-legacy"]),
  },
  {
    file: "mcu-phases-1-3.ts",
    exportName: "MCU_PHASES_1_3_ENTRIES",
    eras: new Set(["mcu-phase-one", "mcu-phase-two", "mcu-phase-three"]),
  },
  {
    file: "multiverse-saga.ts",
    exportName: "MULTIVERSE_SAGA_ENTRIES",
    eras: new Set(["multiverse-saga"]),
  },
];

fs.mkdirSync(entriesDir, { recursive: true });

let totalWritten = 0;
for (const group of GROUPS) {
  const subset = converted.filter((entry) => group.eras.has(entry.eraId));
  totalWritten += subset.length;

  const content = `import type { CatalogEntry } from "@/types/catalog";

// Auto-generated deterministically from data.js via scripts/convert-legacy-data.mjs.
// Do not fabricate missing release dates, descriptions, or runtime metadata.
export const ${group.exportName}: readonly CatalogEntry[] = ${JSON.stringify(subset, null, 2)} as const;
`;

  fs.writeFileSync(path.join(entriesDir, group.file), content, "utf8");
  console.log(`Wrote ${group.file}: ${subset.length} entries`);
}

if (totalWritten !== 179) {
  throw new Error(`Expected 179 total entries, wrote ${totalWritten}`);
}
console.log(`Verified total converted entries: ${totalWritten}`);
