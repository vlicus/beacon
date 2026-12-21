import { z } from 'zod'
import { LATIN_AMERICA } from '@lib/countries'
import { PROVINCE_IDS } from '@lib/provinces'
import { LEVELS, SourceIdSchema, WORK_MODES, type Job } from '@lib/schemas/job'
import { TECH_IDS } from '@lib/technologies'

/** The deepest /api/jobs page: 250 pages of 20 jobs. */
export const MAX_PAGE = 250

export const SinceSchema = z.enum(['DAY', 'WEEK', 'MONTH'])
export const SINCE_DAYS: Record<z.infer<typeof SinceSchema>, number> = { DAY: 1, WEEK: 7, MONTH: 30 }

/**
 * A comma-separated URL list, as people and AIs write it: trimmed, case fixed, unknown and repeated
 * values dropped, in `allowed` order (so the same filters always make the same URL).
 */
function csvList<const T extends string>(allowed: readonly T[], fixCase: (value: string) => string) {
	return z
		.string()
		.transform(value => {
			const wanted = new Set(value.split(',').map(item => fixCase(item.trim())))
			return allowed.filter(item => wanted.has(item))
		})
		.catch([])
}

/**
 * /api/jobs search params. A bad value falls back to its default instead of
 * failing, so a hand-edited URL, or one an AI wrote, still shows jobs. The
 * client's URL filters use the same shape without `page`.
 */
export const JobsQuerySchema = z.object({
	q: z.string().trim().max(100).catch(''),
	tech: csvList([...TECH_IDS].sort(), value => value.toLowerCase()),
	level: csvList(LEVELS, value => value.toUpperCase()),
	// No UNKNOWN: a URL with only that works as no filter.
	mode: csvList(WORK_MODES, value => value.toUpperCase()),
	province: csvList(PROVINCE_IDS, value => value.toLowerCase()),
	since: z
		.string()
		.transform(value => value.toUpperCase())
		.pipe(SinceSchema)
		.optional()
		.catch(undefined),
	/** At least this many EUR a year. */
	salary: z.coerce.number().int().min(1).max(1_000_000).optional().catch(undefined),
	source: SourceIdSchema.optional().catch(undefined),
	/** A Latin American country. Spain is no country, so / and /?country=ES are the same URL and cache entry. */
	country: z
		.string()
		.transform(value => value.toUpperCase())
		.pipe(z.enum(LATIN_AMERICA))
		.optional()
		.catch(undefined),
	page: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1)
})

/** The list filters kept in the page URL, and /api/jobs/count's query: /api/jobs's query without `page`. */
export const JobFiltersSchema = JobsQuerySchema.omit({ page: true })
export type JobFilters = z.infer<typeof JobFiltersSchema>

/** A URL's search params as JobsQuerySchema reads them: a list may also repeat its key (tech=a&tech=b). */
export function paramsToQuery(params: URLSearchParams) {
	return {
		...Object.fromEntries(params),
		tech: params.getAll('tech').join(','),
		level: params.getAll('level').join(','),
		mode: params.getAll('mode').join(','),
		province: params.getAll('province').join(',')
	}
}

/**
 * Search params as a query string whose lists keep their commas, as people and AIs write them: a query
 * needs no escaping for ",", and a typed "%" is already "%25", so every "%2C" here was a comma.
 */
export function toQueryString(params: URLSearchParams) {
	return params.toString().replaceAll('%2C', ',')
}

export type JobsQuery = z.infer<typeof JobsQuerySchema>

/** One /api/jobs response. `suggested_q`: `q` found nothing, and this spelling correction of it finds jobs. */
export type JobsPage = { jobs: Job[]; page: number; has_more: boolean; suggested_q?: string }

/** One /api/jobs/count response: every job the filters match, past the last page the list reaches too. */
export type JobsCount = { total: number }
