import { z } from 'zod'
import { LATIN_AMERICA } from '@lib/countries'
import { LEVELS } from '@lib/schemas/job'
import { SOURCES } from '@lib/sources'
import { findTechnologies } from '@lib/technologies'
import { PartialFetchError, toText, type Source } from '@scraper/ingest'
import { matchKey, placeOf } from '@scraper/ats/rules'
import { normalizeSalary } from '@scraper/salary'

// `sort=recent` pages by date: the default order ranks by activity and shifts while we walk it.
// `ai_training=hide` drops AI data-annotation and rating gigs, about 19 % of the feed on 2026-12-15, none of
// them dev jobs.
const SEARCH_URL = 'https://himalayas.app/jobs/api/search?sort=recent&ai_training=hide'
// `country=XX` keeps the jobs open to applicants in that country, worldwide ones included. Spain's search
// reads the worldwide jobs; every other country leaves them out, or each would come back 19 times.
const SEARCHES = [
	{ country: 'ES', url: `${SEARCH_URL}&country=ES` },
	...LATIN_AMERICA.map(country => ({ country, url: `${SEARCH_URL}&country=${country}&exclude_worldwide=true` }))
]
// A quick run reads only Spain: about 300 pages instead of 2,750.
export const QUICK_SEARCHES = SEARCHES.slice(0, 1)
// The free key allows 60 requests a minute.
const PAGE_GAP_MS = 1100
const MAX_ATTEMPTS = 3
// Per search. Spain had about 300 pages on 2026-12-21; far past that means the feed never ends.
const MAX_PAGES = 1000
// A run takes 65-70 min. Stopped by ingest.yml's 120 min instead, it would save nothing and log nothing.
const TIME_LIMIT_MS = 95 * 60 * 1000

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
	const place = placeOf(
		job.locationRestrictions.map(text => ({ text })),
		'REMOTE'
	)
	// Places named, none of them known: no countries would read as worldwide and show it in every country.
	if (job.locationRestrictions.length > 0 && place.countries.length === 0 && !place.openToSpain) return null
	const description = toText(job.description)
	return {
		source: 'himalayas',
		external_id: job.guid,
		title: job.title,
		company: job.companyName,
		location: job.locationRestrictions.join('; ') || null,
		countries: place.countries,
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

type Deps = { fetch: typeof fetch; sleep: (ms: number) => Promise<void>; key: string; now: () => number; deadline: number }

type Search = (typeof SEARCHES)[number]

/**
 * Walks each search, Spain first, page by page until an empty one. A short page can come before the end,
 * so it doesn't stop. A page that fails, the time limit or a search that never ends stops the walk with a
 * PartialFetchError holding every page already read, the earlier searches' included.
 */
export async function fetchAllJobs(deps: Deps, searches = SEARCHES): Promise<unknown[]> {
	const jobs: unknown[] = []
	for (const search of searches) {
		for (let page = 1; ; page++) {
			if (page > MAX_PAGES) {
				throw new PartialFetchError(jobs, new Error(`Himalayas ${search.country}: no empty page after ${MAX_PAGES} pages`))
			}
			if (deps.now() >= deps.deadline) {
				throw new PartialFetchError(jobs, new Error(`Himalayas stopped at its time limit before ${search.country} page ${page}`))
			}
			let result: ReturnType<typeof normalize>
			try {
				result = normalize(await getPage(search, page, deps))
			} catch (error) {
				throw new PartialFetchError(jobs, error)
			}
			if (result.received === 0) break
			jobs.push(...result.jobs)
			await deps.sleep(PAGE_GAP_MS)
		}
	}
	return jobs
}

/** One page's body. A 429, a server error or a failed connection is asked again, MAX_ATTEMPTS times in all. */
async function getPage(search: Search, page: number, { fetch, sleep, key }: Deps): Promise<unknown> {
	const name = `Himalayas ${search.country} page ${page}`
	for (let attempt = 1; ; attempt++) {
		let failure: Error
		let retry = true
		let seconds = NaN
		try {
			const res = await fetch(`${search.url}&page=${page}`, {
				headers: { Authorization: `Bearer ${key}` },
				signal: AbortSignal.timeout(30_000)
			})
			if (res.ok) return await res.json()
			failure = new Error(`${name} answered ${res.status}`)
			// Any other status, like a rejected key, would answer the same again.
			retry = res.status === 429 || res.status >= 500
			seconds = Number(res.headers.get('retry-after'))
		} catch (error) {
			// fetch only says "fetch failed": the reason is in its cause.
			const { cause } = error as Error
			let reason = String(error)
			if (cause) reason += ` (${String(cause)})`
			failure = new Error(`${name}: ${reason}`, { cause: error })
		}
		if (!retry || attempt >= MAX_ATTEMPTS) throw failure
		// Retry-After may be missing or an HTTP date; then wait a minute.
		if (!Number.isFinite(seconds) || seconds <= 0) seconds = 60
		console.warn(`${failure.message}; asking again in ${seconds} s`)
		await sleep(seconds * 1000)
	}
}

export const himalayas: Source = {
	id: 'himalayas',
	fetchJobs: ({ runtime, quick }) => {
		let searches = SEARCHES
		if (quick) searches = QUICK_SEARCHES
		return fetchAllJobs(
			{
				fetch,
				sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
				key: runtime.himalayasKey,
				now: Date.now,
				deadline: Date.now() + TIME_LIMIT_MS
			},
			searches
		)
	}
}
