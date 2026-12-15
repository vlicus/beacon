/**
 * Job sources the scraper ingests. Adding one takes its id here, an adapter in
 * scraper/sources/ and a line in scraper/sources/index.ts; no migration.
 */
export const SOURCE_IDS = ["himalayas"] as const;

export type SourceId = (typeof SOURCE_IDS)[number];

/** Name and home page, for the "via …" attribution link every job card shows. */
export const SOURCES: Record<SourceId, { label: string; homepage: string }> = {
  himalayas: { label: "Himalayas", homepage: "https://himalayas.app" },
};
