import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JobInputSchema } from '@lib/schemas/job'
import ashbyBody from '@scraper/fixtures/ashby.json'
import srDetail from '@scraper/fixtures/smartrecruiters-detail.json'
import srBody from '@scraper/fixtures/smartrecruiters.json'
import type { AtsId, BoardJob } from '@scraper/ats/board'
import { assessJob } from '@scraper/ats/eligible'
import { fakeClient } from '@scraper/ats/fake-client'
import { READERS } from '@scraper/ats/index'
import { PartialFetchError, prepare, type ActiveBoard } from '@scraper/ingest'
import { EXCERPT_LENGTH, readBoards, toJobInput } from '@scraper/sources/ats'

const SEEN_AT = '2026-12-19T06:00:00.000Z'

function job(overrides: Partial<BoardJob> = {}): BoardJob {
	return {
		id: '1',
		title: 'Senior Backend Engineer',
		url: 'https://jobs.example/1',
		company: null,
		places: [{ text: 'Madrid, Spain' }],
		workMode: 'REMOTE',
		description: '<p>Build services in Go.</p>',
		salary: null,
		publishedAt: '2026-12-18T09:00:00.000Z',
		...overrides
	}
}

function activeBoard(overrides: Partial<ActiveBoard> = {}): ActiveBoard {
	return { ats: 'ashby', slug: 'acme', company: 'Acme', excerpt_only: false, ...overrides }
}

/** A job as the ingest stores it: assessed, converted and checked against the schema. */
function convert(boardJob: BoardJob, board = activeBoard(), seenAt = SEEN_AT) {
	const assessment = assessJob(boardJob)
	assert.ok(assessment, 'the job should be eligible')
	return JobInputSchema.parse(toJobInput({ ats: 'ashby', board, job: boardJob, assessment, seenAt }))
}

test('ats: a hybrid job in Madrid keeps its place, mode, province and country', () => {
	const input = convert(job({ places: [{ text: 'Madrid, Spain' }], workMode: 'HYBRID' }))
	assert.equal(input.work_mode, 'HYBRID')
	assert.deepEqual(input.provinces, ['madrid'])
	assert.deepEqual(input.countries, ['ES'])
	assert.equal(input.location, 'Madrid, Spain')
	assert.equal(input.url, 'https://jobs.example/1')
	assert.deepEqual(input.tags, [])
	assert.deepEqual(input.levels, ['SENIOR'])
	assert.equal(input.match_key, 'acme|senior backend engineer')
})

test('ats: a remote job that only names its country has no location text', () => {
	const input = convert(job({ places: [{ text: '', countryCode: 'ES' }], workMode: 'REMOTE' }))
	assert.equal(input.location, null)
	assert.deepEqual(input.countries, ['ES'])
})

test('ats: the company comes from the table, then the API, then the slug', () => {
	assert.equal(convert(job({ company: 'Acme API' }), activeBoard({ company: 'Acme' })).company, 'Acme')
	assert.equal(convert(job({ company: 'Acme API' }), activeBoard({ company: '  ' })).company, 'Acme API')
	assert.equal(convert(job({ company: null }), activeBoard({ company: null, slug: 'knowmad-mood' })).company, 'Knowmad Mood')
})

test('ats: an excerpt-only company shows the start of the description, and technologies still read all of it', () => {
	const long = `<p>${'Build services in Go. '.repeat(40)}We also run Kubernetes.</p>`
	const input = convert(job({ description: long }), activeBoard({ excerpt_only: true }))
	assert.ok(input.description.length <= EXCERPT_LENGTH + 1)
	assert.ok(input.description.endsWith('…'))
	assert.ok(input.technologies.includes('kubernetes'))
})

test('ats: a salary range becomes yearly amounts in its currency', () => {
	const input = convert(job({ salary: { min: 50000, max: 60000, currency: 'EUR', period: 'year' } }))
	assert.deepEqual([input.salary_min, input.salary_max, input.salary_currency, input.salary_eur], [50000, 60000, 'EUR', 60000])
	assert.equal(convert(job({ salary: null })).salary_min, null)
})

test('ats: a job without a date takes the run time', () => {
	assert.equal(convert(job({ publishedAt: null }), activeBoard(), SEEN_AT).published_at, SEEN_AT)
})

test('ats: assessJob turns down a title that is not tech, or a place not open to Spain', () => {
	assert.equal(assessJob(job({ title: 'Account Executive' })), null)
	assert.equal(assessJob(job({ places: [{ text: 'Austin, Texas, United States' }], workMode: 'ONSITE' })), null)
})

// The fixtures and URLs of scraper/ats/ashby.test.ts and scraper/ats/smartrecruiters.test.ts.
const ashbyUrl = (slug: string) => `https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=true`
const ASHBY_LINEAR = ashbyUrl('linear')
const SR_POSTINGS = 'https://api.smartrecruiters.com/v1/companies/Inetum2/postings'
const SR_PAGE = `${SR_POSTINGS}?limit=100&offset=0`

const deps = (ats: AtsId, bodies: Record<string, string>) => ({ ats, reader: READERS[ats], client: fakeClient(bodies), seenAt: SEEN_AT, deadline: Infinity })

test('ats: reads each board and keeps only its eligible jobs', async () => {
	// Linear's fixture: two eligible jobs (remote in Europe), two that are not, and one unlisted copy.
	const jobs = await readBoards([activeBoard({ slug: 'linear' })], deps('ashby', { [ASHBY_LINEAR]: JSON.stringify(ashbyBody) }))
	const ids = jobs.map(job => JobInputSchema.parse(job).external_id)
	assert.deepEqual(
		ids.map(id => id.slice(0, 'linear/'.length + 8)),
		['linear/d3bc1ced', 'linear/1d652292']
	)
})

test('ats: a board that is gone is not a failure', async () => {
	const jobs = await readBoards([activeBoard({ slug: 'linear' }), activeBoard({ slug: 'gone' })], deps('ashby', { [ASHBY_LINEAR]: JSON.stringify(ashbyBody) }))
	assert.equal(jobs.length, 2)
})

test('ats: one board in five failing is fine; two fail the source and keep the jobs read', async () => {
	const ok = { jobs: [] }
	const bodies = {
		[ASHBY_LINEAR]: JSON.stringify(ashbyBody),
		[ashbyUrl('a')]: JSON.stringify(ok),
		[ashbyUrl('b')]: JSON.stringify(ok),
		[ashbyUrl('c')]: '<html>'
	}
	const five = ['linear', 'a', 'b', 'c', 'd'].map(slug => activeBoard({ slug }))
	assert.equal((await readBoards(five, deps('ashby', { ...bodies, [ashbyUrl('d')]: JSON.stringify(ok) }))).length, 2)
	await assert.rejects(readBoards(five, deps('ashby', { ...bodies, [ashbyUrl('d')]: '<html>' })), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 2)
		return true
	})
})

test('ats: a job whose detail is gone is dropped, and the rest of its board kept', async () => {
	// Two eligible SmartRecruiters postings; only the first still has its detail.
	const javaDev = { ...srBody.content[2], name: 'Desarrollador/a Java', location: { country: 'es', remote: true, hybrid: false } }
	const list = {
		...srBody,
		totalFound: 2,
		content: [
			{ ...javaDev, id: '1' },
			{ ...javaDev, id: '2' }
		]
	}
	const jobs = await readBoards(
		[activeBoard({ ats: 'smartrecruiters', slug: 'Inetum2' })],
		deps('smartrecruiters', { [SR_PAGE]: JSON.stringify(list), [`${SR_POSTINGS}/1`]: JSON.stringify(srDetail) })
	)
	assert.deepEqual(
		jobs.map(job => JobInputSchema.parse(job).external_id),
		['Inetum2/1']
	)
	assert.equal(JobInputSchema.parse(jobs[0]).url, srDetail.postingUrl)
})

test('ats: two companies with the same job id keep both jobs', async () => {
	// BambooHR numbers each company's jobs on its own: "601" can be a job at two companies.
	const body = JSON.stringify(ashbyBody)
	const boards = [activeBoard({ slug: 'linear' }), activeBoard({ slug: 'linear-copy' })]
	const jobs = await readBoards(boards, deps('ashby', { [ASHBY_LINEAR]: body, [ashbyUrl('linear-copy')]: body }))
	assert.equal(prepare(jobs).jobs.length, 4)
})

test('ats: no job from any board fails the source, and no board at all is fine', async () => {
	// Every board had eligible jobs at the last discovery: none at all means the API changed, and a green run
	// would let the cleanup delete the whole system's jobs.
	await assert.rejects(readBoards([activeBoard({ slug: 'gone' })], deps('ashby', {})), /no job/)
	assert.deepEqual(await readBoards([], deps('ashby', {})), [])
})

test('ats: past the time limit the boards left count as failed', async () => {
	const pastLimit = { ...deps('ashby', { [ASHBY_LINEAR]: JSON.stringify(ashbyBody) }), deadline: 0 }
	await assert.rejects(readBoards([activeBoard({ slug: 'linear' })], pastLimit), /time limit/)
})
