import { queryOptions as createQueryOptions } from '@tanstack/react-query'
import type { ScraperLog, SourcesResponse } from '@lib/schemas/scraper-log'
import $fetch from '@utils/fetch'

// Everything the browser asks about the job sources goes through here.

/** The newest run of each source, for the status line above the list. */
function queryOptions() {
	return createQueryOptions({
		queryKey: ['sources'],
		queryFn: ({ signal }) => $fetch<SourcesResponse>('/api/sources', { signal })
	})
}

/** One line of the status: Himalayas, or the company boards of every system together. */
export type RunSummary = { key: 'himalayas' | 'boards'; failed: boolean; count: number; startedAt: string }

/**
 * The status line's runs. Himalayas stays as it is; the company boards of the eight systems fold into one line that
 * fails if any of them failed, counts all their jobs and says when the system most behind ran. A line with no runs is left out.
 */
function summarize(runs: ScraperLog[]): RunSummary[] {
	const summaries: RunSummary[] = []

	const himalayas = runs.find(run => run.source === 'himalayas')
	if (himalayas) {
		summaries.push({ key: 'himalayas', failed: himalayas.status === 'error', count: himalayas.jobs_upserted, startedAt: himalayas.started_at })
	}

	const boards = runs.filter(run => run.source !== 'himalayas')
	if (boards.length > 0) {
		const oldest = [...boards].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))[0]
		summaries.push({
			key: 'boards',
			failed: boards.some(run => run.status === 'error'),
			count: boards.reduce((total, run) => total + run.jobs_upserted, 0),
			startedAt: oldest.started_at
		})
	}

	return summaries
}

const Sources = { queryOptions, summarize }

export default Sources
