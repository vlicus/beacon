import { queryOptions as createQueryOptions } from '@tanstack/react-query'
import type { SourcesResponse } from '@lib/schemas/scraper-log'
import $fetch from '@utils/fetch'

// Everything the browser asks about the job sources goes through here.

/** The newest run of each source, for the status line above the list. */
function queryOptions() {
	return createQueryOptions({
		queryKey: ['sources'],
		queryFn: ({ signal }) => $fetch<SourcesResponse>('/api/sources', { signal })
	})
}

const Sources = { queryOptions }

export default Sources
