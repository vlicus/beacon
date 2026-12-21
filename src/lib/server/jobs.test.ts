import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import type { Job } from '@lib/schemas/job'
import { JobsQuerySchema, MAX_PAGE } from '@lib/schemas/jobs-query'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { countJobs, PAGE_SIZE, queryJobs, queryLatestRuns } from '@lib/server/jobs'
import { SOURCE_IDS } from '@lib/sources'

/** A client whose requests never leave the process: it records each URL and JSON body and answers with `rows`. */
function fakeDb(rows: unknown[]) {
	const urls: URL[] = []
	const bodies: unknown[] = []
	const db = createClient('https://db.test', 'sb_publishable_test', {
		auth: { persistSession: false, autoRefreshToken: false },
		global: {
			fetch: async (input, init) => {
				const request = new Request(input, init)
				urls.push(new URL(request.url))
				if (request.body) bodies.push(await request.json())
				return Response.json(rows)
			}
		}
	})
	return { db, urls, bodies }
}

/** Like fakeDb, but `answer` picks the reply for each request from its path and JSON body. A Response is sent as is. */
function routedDb(answer: (path: string, body: Record<string, unknown>) => unknown) {
	const calls: { path: string; body: Record<string, unknown> }[] = []
	const db = createClient('https://db.test', 'sb_publishable_test', {
		auth: { persistSession: false, autoRefreshToken: false },
		global: {
			fetch: async (input, init) => {
				const request = new Request(input, init)
				const call = { path: new URL(request.url).pathname, body: await request.json() }
				calls.push(call)
				const reply = answer(call.path, call.body)
				if (reply instanceof Response) return reply
				return Response.json(reply)
			}
		}
	})
	return { db, calls }
}

const SEARCH = '/rest/v1/rpc/search_jobs'
const CORRECT = '/rest/v1/rpc/correct_search'

function job(n: number): Job {
	return {
		id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
		source: 'himalayas',
		external_id: String(n),
		title: `Job ${n}`,
		company: 'Acme',
		location: null,
		countries: [],
		provinces: [],
		url: `https://himalayas.app/companies/acme/jobs/${n}`,
		description: '',
		tags: [],
		technologies: [],
		levels: [],
		work_mode: 'REMOTE',
		salary_min: null,
		salary_max: null,
		salary_currency: null,
		salary_eur: null,
		published_at: '2026-12-14T20:19:45.09646+00:00',
		first_seen_at: '2026-12-14T20:19:45.09646+00:00',
		last_seen_at: '2026-12-14T20:19:45.09646+00:00'
	}
}

const jobs = (count: number) => Array.from({ length: count }, (_, i) => job(i + 1))

test('queryJobs passes every filter to search_jobs and asks for one row more than a page', async () => {
	const { db, urls, bodies } = fakeDb(jobs(PAGE_SIZE + 1))
	const now = new Date('2026-12-15T12:00:00Z')
	const page = await queryJobs(
		db,
		{
			q: 'react dev',
			tech: ['react', 'typescript'],
			level: ['SENIOR'],
			mode: ['HYBRID'],
			province: ['madrid'],
			since: 'WEEK',
			salary: 50000,
			source: 'himalayas',
			country: 'MX',
			page: 3
		},
		now
	)

	const [url] = urls
	assert.equal(url.pathname, '/rest/v1/rpc/search_jobs')
	// The tsvector column is large and not part of JobSchema.
	assert.ok(!url.searchParams.get('select')?.split(',').includes('search'))
	assert.deepEqual(bodies[0], {
		query: 'react dev',
		tech_ids: ['react', 'typescript'],
		level_ids: ['SENIOR'],
		mode_ids: ['HYBRID'],
		province_ids: ['madrid'],
		published_since: '2026-12-08T12:00:00.000Z',
		min_salary_eur: 50000,
		source_id: 'himalayas',
		country_code: 'MX',
		page_offset: 2 * PAGE_SIZE,
		page_limit: PAGE_SIZE + 1
	})

	assert.equal(page.page, 3)
	assert.equal(page.jobs.length, PAGE_SIZE)
	assert.equal(page.has_more, true)
})

test('queryJobs without filters sends empty ones and Spain, and a short page has no more', async () => {
	const { db, bodies } = fakeDb(jobs(PAGE_SIZE))
	const page = await queryJobs(db, JobsQuerySchema.parse({}))

	assert.deepEqual(bodies[0], {
		query: '',
		tech_ids: [],
		level_ids: [],
		mode_ids: [],
		province_ids: [],
		published_since: null,
		min_salary_eur: null,
		source_id: null,
		country_code: 'ES',
		page_offset: 0,
		page_limit: PAGE_SIZE + 1
	})
	assert.equal(page.jobs.length, PAGE_SIZE)
	assert.equal(page.has_more, false)
})

test('queryJobs reports no more pages at the last page the API accepts', async () => {
	// Asking for page MAX_PAGE + 1 would fall back to page 1, and the list would loop.
	const { db } = fakeDb(jobs(PAGE_SIZE + 1))
	const page = await queryJobs(db, JobsQuerySchema.parse({ page: MAX_PAGE }))
	assert.equal(page.page, MAX_PAGE)
	assert.equal(page.has_more, false)
})

test('queryJobs rejects a row that breaks JobSchema instead of passing it on', async () => {
	const { db } = fakeDb([{ ...job(1), url: 'not a url' }])
	await assert.rejects(queryJobs(db, JobsQuerySchema.parse({})))
})

test('countJobs sends the list filters without a limit, and returns the total PostgREST counted', async () => {
	const { db, calls } = routedDb(() => Response.json([{ id: job(1).id }], { headers: { 'Content-Range': '0-0/273' } }))
	const now = new Date('2026-12-15T12:00:00Z')
	const result = await countJobs(
		db,
		{ q: 'react dev', tech: ['react'], level: ['SENIOR'], mode: ['HYBRID'], province: ['madrid'], since: 'WEEK', salary: 50000, source: 'himalayas' },
		now
	)

	assert.equal(calls[0].path, SEARCH)
	assert.deepEqual(calls[0].body, {
		query: 'react dev',
		tech_ids: ['react'],
		level_ids: ['SENIOR'],
		mode_ids: ['HYBRID'],
		province_ids: ['madrid'],
		published_since: '2026-12-08T12:00:00.000Z',
		min_salary_eur: 50000,
		source_id: 'himalayas',
		country_code: 'ES',
		page_offset: 0,
		// SQL's LIMIT ALL: every match, not one page.
		page_limit: null
	})
	assert.deepEqual(result, { total: 273 })
})

test('countJobs throws when the database fails, so the route answers 502', async () => {
	const { db } = routedDb(() => Response.json({ message: 'boom' }, { status: 500 }))
	await assert.rejects(countJobs(db, JobsQuerySchema.parse({})), /jobs count failed: boom/)
})

test('queryJobs suggests a correction that finds jobs, and keeps the page empty', async () => {
	const { db, calls } = routedDb((path, body) => {
		if (path === CORRECT) return 'typescript'
		if (body.query === 'typescript') return jobs(3)
		return []
	})
	const page = await queryJobs(db, JobsQuerySchema.parse({ q: 'typscript' }))

	// The reader picks the suggestion: a valid word no job has ("mercadona") must not turn into another search.
	assert.equal(page.jobs.length, 0)
	assert.equal(page.has_more, false)
	assert.equal(page.suggested_q, 'typescript')
	assert.deepEqual(
		calls.map(call => call.path),
		[SEARCH, CORRECT, SEARCH]
	)
	assert.deepEqual(calls[1].body, { query: 'typscript' })
})

test('queryJobs suggests nothing when the correction is the same query', async () => {
	const { db, calls } = routedDb(path => {
		if (path === CORRECT) return 'Typscript'
		return []
	})
	const page = await queryJobs(db, JobsQuerySchema.parse({ q: 'typscript' }))

	assert.equal(page.suggested_q, undefined)
	assert.equal(calls.filter(call => call.path === SEARCH).length, 1)
})

test('queryJobs suggests nothing when the correction finds no jobs either', async () => {
	const { db } = routedDb(path => {
		if (path === CORRECT) return 'typescript'
		return []
	})
	const page = await queryJobs(db, JobsQuerySchema.parse({ q: 'typscript' }))

	assert.equal(page.suggested_q, undefined)
})

test('queryJobs ignores a failing correction, and logs it', async t => {
	// Say, while the deploy is live and the migration that adds correct_search is not applied yet.
	const { db } = routedDb(path => {
		if (path === CORRECT) return Response.json({ message: 'Could not find the function' }, { status: 404 })
		return []
	})
	const logged = t.mock.method(console, 'error', () => {})
	const page = await queryJobs(db, JobsQuerySchema.parse({ q: 'typscript' }))

	assert.equal(page.jobs.length, 0)
	assert.equal(page.suggested_q, undefined)
	// Otherwise a broken function in production (a lost grant, a dropped view) would go unnoticed.
	assert.equal(logged.mock.callCount(), 1)
	assert.match(String(logged.mock.calls[0].arguments.join(' ')), /correct_search.*Could not find the function/)
})

test('queryJobs does not correct an empty query or a search with jobs', async () => {
	const empty = routedDb(() => [])
	await queryJobs(empty.db, JobsQuerySchema.parse({}))
	const found = routedDb(() => jobs(2))
	await queryJobs(found.db, JobsQuerySchema.parse({ q: 'react' }))

	for (const { calls } of [empty, found]) {
		assert.deepEqual(
			calls.map(call => call.path),
			[SEARCH]
		)
	}
})

test('queryJobs only suggests on the first page', async () => {
	// An empty later page is the end of a list that had jobs, not a search that found none.
	const { db, calls } = routedDb(path => {
		if (path === CORRECT) return 'typescript'
		return []
	})
	const page = await queryJobs(db, JobsQuerySchema.parse({ q: 'typscript', page: 2 }))

	assert.equal(page.suggested_q, undefined)
	assert.deepEqual(
		calls.map(call => call.path),
		[SEARCH]
	)
})

test('queryLatestRuns keeps the newest run of each known source', async () => {
	const run = (id: number, source: ScraperLog['source'], started_at: string): ScraperLog => ({
		id,
		source,
		started_at,
		duration_ms: 1000,
		status: 'success',
		jobs_found: 12,
		jobs_upserted: 12,
		jobs_invalid: 0,
		error: null
	})
	const { db, urls } = fakeDb([run(2, 'himalayas', '2026-12-15T06:17:00+00:00'), run(1, 'himalayas', '2026-12-14T18:17:00+00:00')])
	const { runs } = await queryLatestRuns(db)

	assert.deepEqual(
		runs.map(r => r.id),
		[2]
	)
	const [url] = urls
	assert.equal(url.pathname, '/rest/v1/scraper_logs')
	assert.equal(url.searchParams.get('source'), `in.(${SOURCE_IDS.join(',')})`)
	assert.equal(url.searchParams.get('order'), 'started_at.desc')
})
