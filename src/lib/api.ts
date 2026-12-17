import { infiniteQueryOptions } from '@tanstack/react-query'
import type { z } from 'zod'
import { JobsQuerySchema, paramsToQuery, toQueryString, type JobsPage } from '@lib/schemas/jobs-query'
import type { SourcesResponse } from '@lib/schemas/scraper-log'

// Browser side of /api. The responses come from our own Route Handlers, which already validated the rows.

/** The list filters kept in the page URL: /api/jobs's query without `page`. */
export const JobFiltersSchema = JobsQuerySchema.omit({ page: true })
export type JobFilters = z.infer<typeof JobFiltersSchema>

/** The filters in a page URL. The home page's server render and JobBoard both read them here, so they build the same query key. */
export function filtersFromParams(params: URLSearchParams) {
	return JobFiltersSchema.parse(paramsToQuery(params))
}

/** The same filters always give the same string, so the page URL stays tidy and the CDN reuses its entries. */
export function filtersToQuery({ q, tech, level, since, salary, source, page }: JobFilters & { page?: number }) {
	const params = new URLSearchParams()
	if (q) params.set('q', q)
	if (tech.length > 0) params.set('tech', tech.join(','))
	if (level.length > 0) params.set('level', level.join(','))
	if (since) params.set('since', since)
	if (salary) params.set('salary', String(salary))
	if (source) params.set('source', source)
	if (page) params.set('page', String(page))
	return toQueryString(params)
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
	const res = await fetch(url, { signal })
	if (!res.ok) throw new Error(`${url} answered ${res.status}`)
	return res.json()
}

export function fetchJobsPage(filters: JobFilters, page: number, signal: AbortSignal) {
	return getJson<JobsPage>(`/api/jobs?${filtersToQuery({ ...filters, page })}`, signal)
}

/**
 * The job list's infinite query: one cache entry per set of filters, pages counted from 1. The home
 * page's server render uses the same options with its own queryFn, so both sides fill the same entry.
 */
export function jobsQueryOptions(filters: JobFilters) {
	return infiniteQueryOptions({
		queryKey: ['jobs', filters],
		queryFn: ({ pageParam, signal }) => fetchJobsPage(filters, pageParam, signal),
		initialPageParam: 1,
		getNextPageParam: (lastPage: JobsPage) => {
			if (!lastPage.has_more) return undefined
			return lastPage.page + 1
		}
	})
}

export function fetchSources(signal: AbortSignal) {
	return getJson<SourcesResponse>('/api/sources', signal)
}
