/**
 * Job sources the scraper ingests. Adding one takes its id here, an adapter in
 * scraper/sources/ and a line in scraper/sources/index.ts; no migration.
 */
export const SOURCE_IDS = ['himalayas'] as const

export type SourceId = (typeof SOURCE_IDS)[number]

/**
 * Name and home page, for the "via …" attribution link every job card shows, and the source's categories the
 * scraper keeps as tech (from a full pass on 2026-12-15), which the "Uncategorized" badge names as examples.
 */
export const SOURCES: Record<SourceId, { label: string; homepage: string; techCategories: string[] }> = {
	himalayas: { label: 'Himalayas', homepage: 'https://himalayas.app', techCategories: ['Developer', 'Data Science', 'Hardware Engineer'] }
}
