/**
 * Job sources the scraper ingests. Adding one takes its id here, an adapter in
 * scraper/sources/ and a line in scraper/sources/index.ts; no migration.
 */
export const SOURCE_IDS = ['himalayas', 'ashby', 'greenhouse', 'smartrecruiters', 'teamtailor', 'workable', 'recruitee', 'lever', 'bamboohr'] as const

export type SourceId = (typeof SOURCE_IDS)[number]

/**
 * Name and home page, for the "via …" attribution link every job card shows, and, for a source with categories, the
 * ones the scraper keeps as tech (from a full pass on 2026-12-15), which the "Uncategorized" badge names as examples.
 */
export const SOURCES: Record<SourceId, { label: string; homepage: string; techCategories?: string[] }> = {
	himalayas: { label: 'Himalayas', homepage: 'https://himalayas.app', techCategories: ['Developer', 'Data Science', 'Hardware Engineer'] },
	ashby: { label: 'Ashby', homepage: 'https://www.ashbyhq.com' },
	greenhouse: { label: 'Greenhouse', homepage: 'https://www.greenhouse.com' },
	smartrecruiters: { label: 'SmartRecruiters', homepage: 'https://www.smartrecruiters.com' },
	teamtailor: { label: 'Teamtailor', homepage: 'https://www.teamtailor.com' },
	workable: { label: 'Workable', homepage: 'https://www.workable.com' },
	recruitee: { label: 'Recruitee', homepage: 'https://recruitee.com' },
	lever: { label: 'Lever', homepage: 'https://www.lever.co' },
	bamboohr: { label: 'BambooHR', homepage: 'https://www.bamboohr.com' }
}
