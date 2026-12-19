import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoardNotFoundError, type BoardJob, type BoardReader } from '@scraper/ats/board'
import {
	discoverSystem,
	dropsToWrite,
	planBoards,
	readAllBoards,
	rowsToWrite,
	systemEmpty,
	systemFailed,
	weeklyOrder,
	type BoardResult,
	type BoardRow,
	type PlannedBoard,
	type SystemDeps
} from '@scraper/ats/discover'
import { fakeClient } from '@scraper/ats/fake-client'
import type { ListedBoard } from '@scraper/ats/storesignal'

const listed = (ats: ListedBoard['ats'], slug: string, company: string | null = slug): ListedBoard => ({ ats, slug, company })
const row = (ats: string, slug: string, extra: Partial<BoardRow> = {}): BoardRow => ({ ats, slug, company: null, excluded: false, ...extra })
const planned = (slug: string, extra: Partial<PlannedBoard> = {}): PlannedBoard => ({ ats: 'lever', slug, company: slug, known: false, ...extra })

const slugs = (boards: PlannedBoard[] | undefined) => (boards ?? []).map(board => board.slug)

test('plan: excluded boards are not read', () => {
	const plan = planBoards([listed('lever', 'jobgether'), listed('lever', 'weloglobal')], [row('lever', 'jobgether', { excluded: true })])
	assert.deepEqual(slugs(plan.get('lever')), ['weloglobal'])
})

test('plan: a board added by hand is read after the listed ones', () => {
	const plan = planBoards(
		[listed('ashby', 'linear'), listed('ashby', 'supabase')],
		[row('ashby', 'handmade', { company: 'Hand Made' }), row('ashby', 'linear')]
	)
	const ashby = plan.get('ashby') ?? []
	assert.deepEqual(slugs(ashby), ['linear', 'supabase', 'handmade'])
	assert.deepEqual(ashby[2], { ats: 'ashby', slug: 'handmade', company: 'Hand Made', known: true })
})

test('plan: a listed board that is also in the table is planned once, as known', () => {
	const plan = planBoards(
		[listed('workable', 'frontiersmedia', null), listed('workable', 'other')],
		[row('workable', 'frontiersmedia', { company: 'Frontiers' })]
	)
	const workable = plan.get('workable') ?? []
	assert.deepEqual(slugs(workable), ['frontiersmedia', 'other'])
	assert.deepEqual(workable[0], { ats: 'workable', slug: 'frontiersmedia', company: 'Frontiers', known: true })
	assert.equal(workable[1].known, false)
})

test('plan: a table row of an unknown system is ignored', () => {
	const plan = planBoards([], [row('personio', 'acme'), row('greenhouse', 'feverup')])
	assert.deepEqual(
		[...plan.values()].flat().map(board => `${board.ats}/${board.slug}`),
		['greenhouse/feverup']
	)
})

test('weekly order: one week from the end, the next in list order', () => {
	const boards = [planned('first'), planned('middle'), planned('last')]
	// The first run, on Friday 18-12, read in list order: the cron's first Monday starts from the end.
	assert.deepEqual(slugs(weeklyOrder(boards, Date.parse('2026-12-21T01:00:00Z'))), ['last', 'middle', 'first'])
	assert.deepEqual(slugs(weeklyOrder(boards, Date.parse('2026-12-28T01:00:00Z'))), ['first', 'middle', 'last'])
	assert.deepEqual(slugs(boards), ['first', 'middle', 'last'], 'the plan itself is left as it was')
})

function job(title: string, places: BoardJob['places'], company: string | null = null): BoardJob {
	return { id: title, title, url: 'https://a.test', company, places, workMode: 'UNKNOWN', description: null, salary: null, publishedAt: null }
}

const SPAIN = [{ text: 'Madrid, Spain', countryCode: 'ES' }]
const LONDON = [{ text: 'London, United Kingdom', countryCode: 'GB' }]

function deps(reader: BoardReader, extra: Partial<SystemDeps> = {}) {
	const saved: BoardResult[] = []
	const all: SystemDeps = {
		reader,
		client: fakeClient({}),
		now: () => 0,
		deadline: 1,
		onResult: async result => {
			saved.push(result)
		},
		...extra
	}
	return { deps: all, saved }
}

test('discover: counts the eligible jobs of each board', async () => {
	const asked: unknown[] = []
	const reader: BoardReader = {
		async listJobs(slug, _client, options) {
			asked.push(options)
			return [job('Backend Engineer', SPAIN, 'Acme Corp'), job('Frontend Developer', SPAIN), job('Backend Engineer', LONDON)]
		}
	}
	const { deps: system, saved } = deps(reader)
	const { results, stoppedAtDeadline } = await discoverSystem([planned('acme', { company: null })], system)
	assert.equal(stoppedAtDeadline, false)
	assert.deepEqual(results, [{ board: planned('acme', { company: null }), outcome: 'read', eligibleJobs: 2, company: 'Acme Corp' }])
	assert.deepEqual(saved, results)
	assert.deepEqual(asked, [{ descriptions: false }])
})

test('discover: a board that is gone is not-found with 0', async () => {
	const reader: BoardReader = {
		async listJobs(slug) {
			throw new BoardNotFoundError(`https://a.test/${slug}`)
		}
	}
	const { results } = await discoverSystem([planned('gone')], deps(reader).deps)
	assert.deepEqual(results, [{ board: planned('gone'), outcome: 'not-found', eligibleJobs: 0, company: 'gone' }])
})

test('discover: a failing board is failed and the run goes on', async () => {
	const reader: BoardReader = {
		async listJobs(slug) {
			if (slug === 'broken') throw new Error('https://a.test/broken did not answer JSON: <!DOCTYPE html>')
			return [job('Backend Engineer', SPAIN)]
		}
	}
	const { results } = await discoverSystem([planned('broken'), planned('fine')], deps(reader).deps)
	assert.equal(results.length, 2)
	assert.equal(results[0].outcome, 'failed')
	assert.equal(results[0].eligibleJobs, 0)
	assert.match(results[0].error ?? '', /did not answer JSON/)
	assert.equal(results[1].outcome, 'read')
	assert.equal(results[1].eligibleJobs, 1)
})

test('discover: stops at the deadline and leaves the rest unread', async () => {
	const read: string[] = []
	const reader: BoardReader = {
		async listJobs(slug) {
			read.push(slug)
			return []
		}
	}
	let time = 0
	const now = () => time
	const onResult = async () => {
		time = 100
	}
	const { results, stoppedAtDeadline } = await discoverSystem(
		[planned('first'), planned('second'), planned('third')],
		deps(reader, { now, deadline: 50, onResult }).deps
	)
	assert.equal(stoppedAtDeadline, true)
	assert.equal(results.length, 1)
	assert.deepEqual(read, ['first'])
})

const result = (board: PlannedBoard, outcome: BoardResult['outcome'], eligibleJobs: number): BoardResult => ({
	board,
	outcome,
	eligibleJobs,
	company: board.company
})
const CHECKED_AT = '2026-12-21T01:00:00.000Z'

test('write: a new board without eligible jobs is not written', () => {
	const rows = rowsToWrite([result(planned('empty'), 'read', 0), result(planned('busy'), 'read', 3), result(planned('gone'), 'not-found', 0)], CHECKED_AT)
	assert.deepEqual(rows, [{ ats: 'lever', slug: 'busy', company: 'busy', eligible_jobs: 3, checked_at: CHECKED_AT }])
})

test('write: a known board that drops to 0 waits for the drops, at the end', () => {
	const results = [
		result(planned('gone', { known: true }), 'not-found', 0),
		result(planned('quiet', { known: true }), 'read', 0),
		result(planned('empty'), 'read', 0),
		result(planned('busy'), 'read', 3)
	]
	assert.deepEqual(
		rowsToWrite(results, CHECKED_AT).map(row => row.slug),
		['busy']
	)
	assert.deepEqual(dropsToWrite(results, CHECKED_AT), [
		{ ats: 'lever', slug: 'gone', company: 'gone', eligible_jobs: 0, checked_at: CHECKED_AT },
		{ ats: 'lever', slug: 'quiet', company: 'quiet', eligible_jobs: 0, checked_at: CHECKED_AT }
	])
})

test('drops: a system where no board has eligible jobs drops none, so an API change cannot empty the table', () => {
	const results = [result(planned('gone', { known: true }), 'not-found', 0), result(planned('quiet', { known: true }), 'read', 0)]
	assert.deepEqual(dropsToWrite(results, CHECKED_AT), [])
})

test("write: a failed board is never written, so it keeps last week's count", () => {
	const results = [result(planned('broken', { known: true }), 'failed', 0), result(planned('new'), 'failed', 0), result(planned('busy'), 'read', 3)]
	assert.deepEqual(
		rowsToWrite(results, CHECKED_AT).map(row => row.slug),
		['busy']
	)
	assert.deepEqual(dropsToWrite(results, CHECKED_AT), [])
})

test('systemEmpty: every board read gave no eligible jobs', () => {
	assert.equal(systemEmpty([result(planned('gone'), 'not-found', 0), result(planned('broken'), 'failed', 0)]), true)
	assert.equal(systemEmpty([result(planned('gone'), 'not-found', 0), result(planned('busy'), 'read', 1)]), false)
	assert.equal(systemEmpty([]), false)
})

test('systemFailed: more than 20 % failed', () => {
	const results = (failed: number) => Array.from({ length: 10 }, (_, index) => result(planned(`board-${index}`), index < failed ? 'failed' : 'read', 0))
	assert.equal(systemFailed(results(2)), false)
	assert.equal(systemFailed(results(3)), true)
	assert.equal(systemFailed([]), false)
})

test('readAllBoards: reads every page of 1,000 rows', async () => {
	const ranges: [number, number][] = []
	const rows = (count: number) => Array.from({ length: count }, (_, index) => row('lever', `board-${index}`))
	const pages = [rows(1000), rows(1000), rows(3)]
	const all = await readAllBoards(async (from, to) => {
		ranges.push([from, to])
		return pages[ranges.length - 1] ?? []
	})
	assert.equal(all.length, 2003)
	assert.deepEqual(ranges, [
		[0, 999],
		[1000, 1999],
		[2000, 2999]
	])
})

test('readAllBoards: a page that fails throws, never a shorter list', async () => {
	await assert.rejects(
		readAllBoards(async from => {
			if (from > 0) throw new Error('boards read failed')
			return Array.from({ length: 1000 }, (_, index) => ({ index }))
		}),
		/boards read failed/
	)
})
