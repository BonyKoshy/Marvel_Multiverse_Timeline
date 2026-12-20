import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const entriesDir = path.join(rootDir, "src", "data", "entries");

const suppliedJsonPath = process.argv[2];
if (!suppliedJsonPath) {
  console.error("Usage: node scripts/enrich-catalog-metadata.mjs <path-to-supplied.json>");
  process.exit(1);
}

const suppliedData = JSON.parse(fs.readFileSync(suppliedJsonPath, "utf8"));
const suppliedEntries = suppliedData.entries;
if (!Array.isArray(suppliedEntries) || suppliedEntries.length !== 179) {
  throw new Error(`Expected 179 supplied entries, got ${suppliedEntries?.length}`);
}

function norm(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ");
}

const GROUPS = [
  { file: "ancient-wwii.ts", exportName: "ANCIENT_WWII_ENTRIES" },
  { file: "foundations-1990s.ts", exportName: "FOUNDATIONS_1990S_ENTRIES" },
  { file: "pre-mcu-legacy.ts", exportName: "PRE_MCU_LEGACY_ENTRIES" },
  { file: "mcu-phases-1-3.ts", exportName: "MCU_PHASES_1_3_ENTRIES" },
  { file: "multiverse-saga.ts", exportName: "MULTIVERSE_SAGA_ENTRIES" },
];

const byKey = new Map();
for (const sup of suppliedEntries) {
  const key = `${sup.contentType}::${norm(sup.title)}`;
  if (byKey.has(key)) {
    throw new Error(`Duplicate supplied key: ${key}`);
  }
  byKey.set(key, sup);
}

let totalIntegrated = 0;

for (const group of GROUPS) {
  const filePath = path.join(entriesDir, group.file);
  const raw = fs.readFileSync(filePath, "utf8");
  const arrStart = raw.indexOf("= [") + 2;
  const arrEnd = raw.lastIndexOf("]");
  const existing = JSON.parse(raw.slice(arrStart, arrEnd + 1));

  const updated = existing.map((entry) => {
    const key = `${entry.type}::${norm(entry.title)}`;
    const sup = byKey.get(key);
    if (!sup) {
      throw new Error(`Unmatched existing entry: ${entry.id} (${key})`);
    }
    if (entry.chronologyOrder !== sup.originalOrder * 10) {
      throw new Error(
        `Order mismatch for ${entry.id}: existing=${entry.chronologyOrder}, supplied=${sup.originalOrder * 10}`,
      );
    }

    const releaseStatus =
      sup.verificationStatus === "announced"
        ? sup.releaseDateType === "exact" || sup.releaseDateType === "month"
          ? "confirmed_upcoming"
          : "announced_tbd"
        : sup.verificationStatus === "verified" ||
            sup.verificationStatus === "cross_verified" ||
            sup.verificationStatus === "estimated"
          ? "released"
          : undefined;

    totalIntegrated++;

    return {
      ...entry,
      externalCatalogId: sup.catalogId,
      releaseYear: sup.releaseYear,
      releaseDate: sup.releaseDate,
      releaseDateType: sup.releaseDateType,
      releaseRegion: sup.releaseRegion,
      releaseType: sup.releaseType,
      releaseDateSource: sup.releaseDateSource,
      secondarySource: sup.secondarySource ?? null,
      sourceUrl: null,
      verificationStatus: sup.verificationStatus,
      ...(sup.researchNotes ? { researchNotes: sup.researchNotes } : {}),
      ...(releaseStatus ? { releaseStatus } : {}),
    };
  });

  const nextContent = `import type { CatalogEntry } from "@/types/catalog";

// Preserves original data.js chronology and immutable internal IDs.
// Enriched with validated US release-date metadata (Phase 4.5).
export const ${group.exportName}: readonly CatalogEntry[] = ${JSON.stringify(updated, null, 2)} as const;
`;
  fs.writeFileSync(filePath, nextContent, "utf8");
  console.log(`Enriched ${group.file}: ${updated.length} entries`);
}

if (totalIntegrated !== 179) {
  throw new Error(`Expected 179 enriched entries, got ${totalIntegrated}`);
}
console.log(`Successfully enriched ${totalIntegrated} entries.`);
