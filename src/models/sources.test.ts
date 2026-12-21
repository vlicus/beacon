import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import Sources from '@models/sources'

function run(source: ScraperLog['source'], status: ScraperLog['status'], jobs_upserted: number, started_at: string): ScraperLog {
	return { id: 1, source, started_at, duration_ms: 1000, status, jobs_found: jobs_upserted, jobs_upserted, jobs_invalid: 0, error: null }
}

test('Sources.summarize folds every source into one line, failed if any failed, as old as the oldest run', () => {
	const runs = [
		run('himalayas', 'success', 120, '2026-12-21T06:00:00Z'),
		run('greenhouse', 'success', 30, '2026-12-21T06:00:00Z'),
		run('lever', 'error', 5, '2026-12-20T18:00:00Z')
	]
	assert.deepEqual(Sources.summarize(runs), [{ key: 'all', failed: true, count: 155, startedAt: '2026-12-20T18:00:00Z' }])
})

test('Sources.summarize: no runs, no line', () => {
	assert.deepEqual(Sources.summarize([]), [])
})

test('Sources.bySource gives one line per source that ran, in the order of SOURCE_IDS', () => {
	const runs = [
		run('lever', 'error', 5, '2026-12-20T18:00:00Z'),
		run('himalayas', 'success', 120, '2026-12-21T06:00:00Z'),
		run('ashby', 'success', 10, '2026-12-21T06:00:00Z')
	]
	assert.deepEqual(Sources.bySource(runs), [
		{ key: 'himalayas', failed: false, count: 120, startedAt: '2026-12-21T06:00:00Z' },
		{ key: 'ashby', failed: false, count: 10, startedAt: '2026-12-21T06:00:00Z' },
		{ key: 'lever', failed: true, count: 5, startedAt: '2026-12-20T18:00:00Z' }
	])
})
