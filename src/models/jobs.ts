import { infiniteQueryOptions, queryOptions as createQueryOptions } from '@tanstack/react-query'
import { JobFiltersSchema, paramsToQuery, toQueryString, type JobFilters, type JobsCount, type JobsPage } from '@lib/schemas/jobs-query'
import $fetch from '@utils/fetch'

// Everything the browser asks about jobs goes through here. The answers come from our own Route
// Handlers, which already validated the rows.

export { JobFiltersSchema, type JobFilters }

/** The filters in a page URL. The home page's server render and JobBoard both read them here, so they build the same query key. */
function fromParams(params: URLSearchParams) {
	return JobFiltersSchema.parse(paramsToQuery(params))
}

/** The same filters always give the same string, so the page URL stays tidy and the CDN reuses its entries. */
function toQuery({ q, country, tech, level, mode, province, since, salary, source, page }: JobFilters & { page?: number }) {
	const params = new URLSearchParams()
	if (q) params.set('q', q)
	if (country) params.set('country', country)
	if (tech.length > 0) params.set('tech', tech.join(','))
	if (level.length > 0) params.set('level', level.join(','))
	if (mode.length > 0) params.set('mode', mode.join(','))
	if (province.length > 0) params.set('province', province.join(','))
	if (since) params.set('since', since)
	if (salary) params.set('salary', String(salary))
	if (source) params.set('source', source)
	if (page) params.set('page', String(page))
	return toQueryString(params)
}

function fetchPage(filters: JobFilters, page: number, signal: AbortSignal) {
	// The query string comes from toQuery, not from ofetch's `query` option: the CDN keys on its order and commas.
	return $fetch<JobsPage>(`/api/jobs?${toQuery({ ...filters, page })}`, { signal })
}

/**
 * The job list's infinite query: one cache entry per set of filters, pages counted from 1. The home
 * page's server render uses the same options with its own queryFn, so both sides fill the same entry.
 */
function queryOptions(filters: JobFilters) {
	return infiniteQueryOptions({
		queryKey: ['jobs', filters],
		queryFn: ({ pageParam, signal }) => fetchPage(filters, pageParam, signal),
		initialPageParam: 1,
		getNextPageParam: (lastPage: JobsPage) => {
			if (!lastPage.has_more) return undefined
			return lastPage.page + 1
		}
	})
}

/** Every job the filters match, for the "of N" above the list. The list shows without it while it loads or if it fails. */
function countQueryOptions(filters: JobFilters) {
	return createQueryOptions({
		queryKey: ['jobsCount', filters],
		queryFn: ({ signal }) => $fetch<JobsCount>(`/api/jobs/count?${toQuery(filters)}`, { signal })
	})
}

const Jobs = { fromParams, toQuery, queryOptions, countQueryOptions }

export default Jobs
