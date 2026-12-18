import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/ashby.json'
import { ashby } from '@scraper/ats/ashby'
import { isEligible } from '@scraper/ats/eligible'
import { fakeClient } from '@scraper/ats/fake-client'

// Linear's board on 2026-12-18, trimmed to four jobs: a fullstack engineer remote in Europe, a product engineer
// in North America with a salary, developer relations in North America and Europe, and a hybrid sales job in
// Singapore. The fifth, an unlisted copy of the first, was added by hand.
const URL = 'https://api.ashbyhq.com/posting-api/job-board/linear?includeCompensation=true'

async function jobs() {
	const list = await ashby.listJobs('linear', fakeClient({ [URL]: JSON.stringify(body) }), { descriptions: false })
	const byId = (prefix: string) => {
		const job = list.find(job => job.id.startsWith(prefix))
		assert.ok(job, prefix)
		return job
	}
	return { list, byId }
}

test('ashby: maps id, title, url, description and date, and workplaceType', async () => {
	const { byId } = await jobs()
	const job = byId('d3bc1ced')
	const raw = body.jobs[0]
	assert.equal(job.id, raw.id)
	assert.equal(job.title, raw.title)
	assert.equal(job.url, raw.jobUrl)
	assert.equal(job.company, null)
	assert.equal(job.description, raw.descriptionHtml)
	assert.equal(job.publishedAt, '2021-04-27T20:13:45.158Z')
	assert.equal(byId('cb8e77a6').workMode, 'HYBRID')
})

test('ashby: drops jobs that are not listed', async () => {
	const { list } = await jobs()
	assert.equal(list.length, 4)
	assert.ok(list.every(job => job.id !== '00000000-0000-4000-8000-000000000000'))
})

test('ashby: Remote with only a region as its place is an eligible remote job', async () => {
	const job = (await jobs()).byId('d3bc1ced')
	assert.equal(job.workMode, 'REMOTE')
	assert.deepEqual(job.places, [{ text: 'Europe, European Union' }])
	assert.equal(isEligible(job), true)
})

test('ashby: secondary locations are places too', async () => {
	const job = (await jobs()).byId('1d652292')
	assert.deepEqual(job.places, [{ text: 'North America, United States' }, { text: 'Europe, European Union' }])
})

test('ashby: the salary component becomes a yearly salary', async () => {
	const { byId } = await jobs()
	assert.deepEqual(byId('12f8f208').salary, { min: 240000, max: 320000, currency: 'USD', period: 'year' })
	assert.equal(byId('d3bc1ced').salary, null)
})
