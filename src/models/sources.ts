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

/** One line of the status: a source, or every source together ('all', whose count the home page does not show). */
export type RunSummary = { key: SourceId | 'all'; failed: boolean; count: number; startedAt: string }

function summaryOf(run: ScraperLog): RunSummary {
	return { key: run.source, failed: run.status === 'error', count: run.jobs_upserted, startedAt: run.started_at }
}

/**
 * The home page's status: every source in one line that fails if any of them failed and says when the source most
 * behind ran. No count: the sources count the jobs they read, of every country, not the ones a reader sees. No runs, no line.
 */
function summarize(runs: ScraperLog[]): RunSummary[] {
	if (runs.length === 0) return []
	const oldest = [...runs].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))[0]
	return [
		{
			key: 'all',
			failed: runs.some(run => run.status === 'error'),
			count: runs.reduce((total, run) => total + run.jobs_upserted, 0),
			startedAt: oldest.started_at
		}
	]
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
