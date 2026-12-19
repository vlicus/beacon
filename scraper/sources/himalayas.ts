import { z } from 'zod'
import { LEVELS } from '@lib/schemas/job'
import { SOURCES } from '@lib/sources'
import { findTechnologies } from '@lib/technologies'
import { PartialFetchError, toText, type Source } from '@scraper/ingest'
import { matchKey, placeOf } from '@scraper/ats/rules'
import { normalizeSalary } from '@scraper/salary'

// `country=ES` already keeps the jobs open to applicants in Spain, worldwide ones included. `sort=recent`
// pages by date: the default order ranks by activity and shifts while we walk it. `ai_training=hide`
// drops AI data-annotation and rating gigs, about 19 % of the feed on 2026-12-15, none of them dev jobs.
const SEARCH_URL = 'https://himalayas.app/jobs/api/search?country=ES&sort=recent&ai_training=hide'
// The free key allows 60 requests a minute.
const PAGE_GAP_MS = 1100
const MAX_ATTEMPTS = 3
// About 300 pages today; far past that means the feed never ends.
const MAX_PAGES = 1000

/** Categories kept as tech. Jobs with no category are kept too. */
const TECH_CATEGORIES = new Set(SOURCES.himalayas.techCategories)

const LEVEL_BY_SENIORITY: Record<string, (typeof LEVELS)[number]> = {
	'Entry-level': 'JUNIOR',
	'Mid-level': 'MID',
	Senior: 'SENIOR',
	Manager: 'LEAD',
	Director: 'LEAD',
	Executive: 'LEAD'
}

const HimalayasJobSchema = z.object({
	guid: z.string(),
	title: z.string(),
	companyName: z.string(),
	applicationLink: z.string(),
	description: z.string().catch(''),
	pubDate: z.number(),
	locationRestrictions: z.array(z.string()).catch([]),
	parentCategories: z.array(z.string()).catch([]),
	seniority: z.array(z.string()).catch([]),
	minSalary: z.number().nullable().catch(null),
	maxSalary: z.number().nullable().catch(null),
	currency: z.string().nullable().catch(null),
	salaryPeriod: z.string().nullable().catch(null)
})

type HimalayasJob = z.infer<typeof HimalayasJobSchema>

const PageSchema = z.object({ jobs: z.array(z.unknown()) })

/** One search page: its tech and uncategorized jobs, and how many the page held before that filter. */
export function normalize(body: unknown) {
	const { jobs } = PageSchema.parse(body)
	const kept: unknown[] = []
	for (const raw of jobs) {
		const parsed = HimalayasJobSchema.safeParse(raw)
		// A job that doesn't parse becomes null, which the runner counts as invalid.
		if (!parsed.success) kept.push(null)
		else if (isWanted(parsed.data)) kept.push(toJobInput(parsed.data))
	}
	return { jobs: kept, received: jobs.length }
}

function isWanted(job: HimalayasJob) {
	if (job.parentCategories.length === 0) return true
	return job.parentCategories.some(category => TECH_CATEGORIES.has(category))
}

function toJobInput(job: HimalayasJob) {
	const description = toText(job.description)
	return {
		source: 'himalayas',
		external_id: job.guid,
		title: job.title,
		company: job.companyName,
		location: job.locationRestrictions.join('; ') || null,
		countries: placeOf(
			job.locationRestrictions.map(text => ({ text })),
			'REMOTE'
		).countries,
		provinces: [],
		match_key: matchKey(job.companyName, job.title),
		// Himalayas asks for its applicationLink, unchanged, on every Apply button.
		url: job.applicationLink,
		description,
		tags: job.parentCategories,
		technologies: findTechnologies(`${job.title}\n${description}`),
		levels: LEVELS.filter(level => job.seniority.some(seniority => LEVEL_BY_SENIORITY[seniority] === level)),
		// Himalayas only lists remote jobs.
		work_mode: 'REMOTE',
		...normalizeSalary(job.minSalary, job.maxSalary, job.currency, job.salaryPeriod),
		// Unix seconds. toJSON() returns null for a bad date instead of throwing.
		published_at: new Date(job.pubDate * 1000).toJSON()
	}
}

type Deps = { fetch: typeof fetch; sleep: (ms: number) => Promise<void>; key: string }

/**
 * Walks every search page until an empty one. A short page can come before the end, so it doesn't stop.
 * A page that fails ends the walk with a PartialFetchError holding the pages already read.
 */
export async function fetchAllJobs(deps: Deps): Promise<unknown[]> {
	const jobs: unknown[] = []
	for (let page = 1; page <= MAX_PAGES; page++) {
		let result: ReturnType<typeof normalize>
		try {
			result = normalize(await getPage(page, deps))
		} catch (error) {
			throw new PartialFetchError(jobs, error)
		}
		if (result.received === 0) return jobs
		jobs.push(...result.jobs)
		await deps.sleep(PAGE_GAP_MS)
	}
	throw new Error(`Himalayas: no empty page after ${MAX_PAGES} pages`)
}

async function getPage(page: number, { fetch, sleep, key }: Deps): Promise<unknown> {
	for (let attempt = 1; ; attempt++) {
		const res = await fetch(`${SEARCH_URL}&page=${page}`, {
			headers: { Authorization: `Bearer ${key}` },
			signal: AbortSignal.timeout(30_000)
		})
		if (res.status === 429 && attempt < MAX_ATTEMPTS) {
			// Retry-After may also be an HTTP date; then wait a minute.
			let seconds = Number(res.headers.get('retry-after'))
			if (!Number.isFinite(seconds) || seconds <= 0) seconds = 60
			await sleep(seconds * 1000)
			continue
		}
		if (!res.ok) throw new Error(`Himalayas page ${page} answered ${res.status}`)
		return res.json()
	}
}

export const himalayas: Source = {
	id: 'himalayas',
	fetchJobs: ({ runtime }) =>
		fetchAllJobs({
			fetch,
			sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
			key: runtime.himalayasKey
		})
}
