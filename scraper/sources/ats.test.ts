import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import { JobInputSchema } from '@lib/schemas/job'
import { ATS_IDS, type BoardJob } from '@scraper/ats/board'
import { assessJob } from '@scraper/ats/eligible'
import type { ActiveBoard } from '@scraper/ingest'
import { EXCERPT_LENGTH, toJobInput } from '@scraper/sources/ats'

const SEEN_AT = '2026-12-19T06:00:00.000Z'

// The ATS ids are not in SOURCE_IDS until their adapters are registered.
const AtsJobInputSchema = JobInputSchema.extend({ source: z.enum(ATS_IDS) })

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
	return AtsJobInputSchema.parse(toJobInput({ ats: 'ashby', board, job: boardJob, assessment, seenAt }))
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
