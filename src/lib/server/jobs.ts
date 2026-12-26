import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { SOURCE_IDS } from '@lib/sources'
import { JobSchema } from '@lib/schemas/job'
import { MAX_PAGE, SINCE_DAYS, type JobFilters, type JobsCount, type JobsPage, type JobsQuery } from '@lib/schemas/jobs-query'
import { ScraperLogSchema, type ScraperLog, type SourcesResponse } from '@lib/schemas/scraper-log'

// Reads for /api/jobs, /api/jobs/count and /api/sources. The client comes in as a parameter, so tests can pass a fake one.

export const PAGE_SIZE = 20

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * For both routes. The CDN keys on the full URL, so each filter and page combination is cached on its own. For a day
 * it answers with an old copy while it asks for a new one, like the home page's cacheLife('hours').
 */
export const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=86400'

// Explicit columns: `search` (a tsvector) is large and not in JobSchema.
const JOB_COLUMNS = Object.keys(JobSchema.shape).join(',')

/** search_jobs's filter arguments. The list and its count both build them here, so the two always agree. */
function filterArgs({ q, tech, level, mode, province, since, salary, source, country }: JobFilters, now: Date) {
	let publishedSince: string | null = null
	if (since) publishedSince = new Date(now.getTime() - SINCE_DAYS[since] * DAY_MS).toISOString()
	return {
		query: q,
		tech_ids: tech,
		level_ids: level,
		mode_ids: mode,
		province_ids: province,
		published_since: publishedSince,
		min_salary_eur: salary ?? null,
		source_id: source ?? null,
		// No country is Spain.
		country_code: country ?? 'ES'
	}
}

/**
 * One page of jobs from the search_jobs function (supabase/migrations), which filters and orders by
 * matching technologies, then newest first. When a query finds nothing, the first page suggests
 * correct_search's spelling correction if that finds jobs. `now` is a parameter so a test can fix the date filter.
 */
export async function queryJobs(db: SupabaseClient, filters: JobsQuery, now = new Date()): Promise<JobsPage> {
	const { q, page } = filters

	async function search(query: string) {
		// One row past the page tells whether another page exists.
		const { data, error } = await db
			.rpc('search_jobs', {
				...filterArgs(filters, now),
				query,
				page_offset: (page - 1) * PAGE_SIZE,
				page_limit: PAGE_SIZE + 1
			})
			.select(JOB_COLUMNS)
		if (error) throw new Error(`jobs query failed: ${error.message}`)
		return z.array(JobSchema).parse(data)
	}

	const rows = await search(q)
	// Only suggested, never searched in its place: a valid word no job has ("mercadona") has a correction too.
	let suggestion: string | undefined
	if (rows.length === 0 && q && page === 1) {
		// A failed correction (say, before its migration is applied) leaves the empty page as it was.
		const { data, error } = await db.rpc('correct_search', { query: q })
		if (error) console.error(`correct_search failed: ${error.message}`)
		if (typeof data === 'string' && data.toLowerCase() !== q.toLowerCase()) {
			const found = await search(data)
			if (found.length > 0) suggestion = data
		}
	}

	return {
		jobs: rows.slice(0, PAGE_SIZE),
		page,
		// Past MAX_PAGE the schema falls back to page 1, which would loop the list.
		has_more: rows.length > PAGE_SIZE && page < MAX_PAGE,
		suggested_q: suggestion
	}
}

/**
 * How many jobs the filters match, counted by the database without sending them. A null page_limit is
 * SQL's LIMIT ALL, and PostgREST counts every row the function returns before its own limit of one.
 */
export async function countJobs(db: SupabaseClient, filters: JobFilters, now = new Date()): Promise<JobsCount> {
	// A POST, not `head: true`: that sends the arguments in the URL, where a null arrives as the text "null".
	const { count, error } = await db
		.rpc('search_jobs', { ...filterArgs(filters, now), page_offset: 0, page_limit: null }, { count: 'exact' })
		.select('id')
		.limit(1)
	if (error) throw new Error(`jobs count failed: ${error.message}`)
	return { total: z.number().int().min(0).parse(count) }
}

/** The newest run of each source. 50 rows cover almost 3 days of two runs a day of the 9 sources. */
export async function queryLatestRuns(db: SupabaseClient): Promise<SourcesResponse> {
	const { data, error } = await db
		.from('scraper_logs')
		.select('*')
		// A retired source's old rows would fail SourceIdSchema.
		.in('source', SOURCE_IDS)
		.order('started_at', { ascending: false })
		.limit(50)
	if (error) throw new Error(`scraper_logs query failed: ${error.message}`)

	const latest = new Map<string, ScraperLog>()
	for (const run of z.array(ScraperLogSchema).parse(data)) {
		if (!latest.has(run.source)) latest.set(run.source, run)
	}
	return { runs: [...latest.values()] }
}
