import { queryOptions as createQueryOptions } from '@tanstack/react-query'
import { SOURCE_IDS, type SourceId } from '@lib/sources'
import $fetch from '@utils/fetch'

import type { ScraperLog, SourcesResponse } from '@lib/schemas/scraper-log'

// Everything the browser asks about the job sources goes through here.

/** The newest run of each source, for the status line above the list. */
function queryOptions() {
	return createQueryOptions({
		queryKey: ['sources'],
		queryFn: ({ signal }) => $fetch<SourcesResponse>('/api/sources', { signal })
	})
}

/** One line of the status: a source, or the company boards of every system together. */
export type RunSummary = { key: SourceId | 'boards'; failed: boolean; count: number; startedAt: string }

function summaryOf(run: ScraperLog): RunSummary {
	return { key: run.source, failed: run.status === 'error', count: run.jobs_upserted, startedAt: run.started_at }
}

/**
 * The status line's runs. Himalayas stays as it is; the company boards of the eight systems fold into one line that
 * fails if any of them failed, counts all their jobs and says when the system most behind ran. A line with no runs is left out.
 */
function summarize(runs: ScraperLog[]): RunSummary[] {
	const summaries: RunSummary[] = []

	const himalayas = runs.find(run => run.source === 'himalayas')
	if (himalayas) summaries.push(summaryOf(himalayas))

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

/** The sources page's runs: one line per source that has run, in the order of SOURCE_IDS. */
function bySource(runs: ScraperLog[]): RunSummary[] {
	const summaries: RunSummary[] = []
	for (const id of SOURCE_IDS) {
		const run = runs.find(candidate => candidate.source === id)
		if (run) summaries.push(summaryOf(run))
	}
	return summaries
}

const Sources = { queryOptions, summarize, bySource }

export default Sources
