import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JobsQuerySchema, paramsToQuery } from '@lib/schemas/jobs-query'
import Jobs, { JobFiltersSchema } from '@models/jobs'

test("JobsQuerySchema tidies lists written by hand or by an AI and drops what it doesn't know", () => {
	const query = JobsQuerySchema.parse({
		tech: ' React, typescript ,vue3x,react',
		level: 'senior,lead,boss',
		since: 'week',
		salary: '50000'
	})
	assert.deepEqual(query.tech, ['react', 'typescript'])
	assert.deepEqual(query.level, ['SENIOR', 'LEAD'])
	assert.equal(query.since, 'WEEK')
	assert.equal(query.salary, 50000)
})

test('JobsQuerySchema ignores retired and invalid params', () => {
	const query = JobsQuerySchema.parse({ remote: '1', source: 'remotive', salary: 'abc', since: 'year' })
	assert.equal('remote' in query, false)
	assert.equal(query.source, undefined)
	assert.equal(query.salary, undefined)
	assert.equal(query.since, undefined)
	assert.deepEqual(query.tech, [])
	assert.deepEqual(query.level, [])
	assert.equal(JobsQuerySchema.parse({ salary: '0' }).salary, undefined)
})

test('JobsQuerySchema reads work modes and provinces as people and AIs write them', () => {
	const query = JobsQuerySchema.parse({ mode: 'hybrid, onsite,unknown,remote', province: 'Valencia,madrid,inventada' })
	assert.deepEqual(query.mode, ['REMOTE', 'HYBRID', 'ONSITE'])
	assert.deepEqual(query.province, ['madrid', 'valencia'])
})

test('an unknown work mode or province works as no filter', () => {
	const query = JobsQuerySchema.parse({ mode: 'unknown', province: 'inventada' })
	assert.deepEqual(query.mode, [])
	assert.deepEqual(query.province, [])
})

test('JobsQuerySchema reads a Latin American country in any case, and Spain or any other as no country', () => {
	assert.equal(JobsQuerySchema.parse({ country: 'mx' }).country, 'MX')
	// Spain is no country, so / and /?country=ES are the same URL and the same cache entry.
	for (const country of ['ES', 'BR', 'xx']) assert.equal(JobsQuerySchema.parse({ country }).country, undefined, country)
})

test('Jobs.toQuery writes the country right after the search, and nothing for Spain', () => {
	assert.equal(Jobs.toQuery(JobFiltersSchema.parse({ q: 'dev', country: 'mx', tech: 'react' })), 'q=dev&country=MX&tech=react')
	assert.equal(Jobs.toQuery(JobFiltersSchema.parse({ country: 'ES', tech: 'react' })), 'tech=react')
})

test('Jobs.toQuery writes the same filters as the same URL, with readable commas', () => {
	const filters = JobFiltersSchema.parse({
		tech: 'typescript,react',
		level: 'LEAD,SENIOR',
		mode: 'onsite,hybrid',
		province: 'valencia,madrid',
		since: 'WEEK',
		salary: '50000'
	})
	assert.equal(Jobs.toQuery(filters), 'tech=react,typescript&level=SENIOR,LEAD&mode=HYBRID,ONSITE&province=madrid,valencia&since=WEEK&salary=50000')
	assert.equal(Jobs.toQuery({ ...filters, page: 2 }).endsWith('&page=2'), true)
})

test('paramsToQuery reads a list written with commas, with a repeated key or both', () => {
	const params = new URLSearchParams(
		'tech=vue&tech=react,typescript&level=senior&level=lead&salary=50000&mode=remote&mode=hybrid&province=madrid&province=sevilla,valencia'
	)
	const filters = JobFiltersSchema.parse(paramsToQuery(params))
	assert.deepEqual(filters.tech, ['react', 'typescript', 'vue'])
	assert.deepEqual(filters.level, ['SENIOR', 'LEAD'])
	assert.deepEqual(filters.mode, ['REMOTE', 'HYBRID'])
	assert.deepEqual(filters.province, ['madrid', 'sevilla', 'valencia'])
	assert.equal(filters.salary, 50_000)
})

test('a search with commas and percent signs survives the trip through the URL', () => {
	const filters = JobFiltersSchema.parse({ q: 'a,b 100%2C', tech: 'react' })
	const back = JobFiltersSchema.parse(paramsToQuery(new URLSearchParams(Jobs.toQuery(filters))))
	assert.deepEqual(back, filters)
})
