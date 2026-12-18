import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/greenhouse.json'
import contentBody from '@scraper/fixtures/greenhouse-content.json'
import { fakeClient } from '@scraper/ats/fake-client'
import { greenhouse } from '@scraper/ats/greenhouse'

// Fever's board on 2026-12-18, trimmed to four jobs: an AI engineer in Spain, an AppSec engineer remote in
// Spain and the same job in Argentina, and a sales job in Madrid. The content file is the same four with ?content=true.
const LIST_URL = 'https://boards-api.greenhouse.io/v1/boards/feverup/jobs'
const CONTENT_URL = `${LIST_URL}?content=true`

const client = () => fakeClient({ [LIST_URL]: JSON.stringify(body), [CONTENT_URL]: JSON.stringify(contentBody) })

test('greenhouse: maps id, title, url, company, place and date', async () => {
	const jobs = await greenhouse.listJobs('feverup', client(), { descriptions: false })
	assert.equal(jobs.length, 4)
	assert.deepEqual(jobs[0], {
		id: '4940097101',
		title: 'AI Engineer – Internal Automation (Forward Deployed)',
		url: 'https://job-boards.eu.greenhouse.io/feverup/jobs/4940097101',
		company: 'Fever',
		places: [{ text: 'Spain' }],
		workMode: 'UNKNOWN',
		description: null,
		salary: null,
		publishedAt: '2026-07-28T16:40:33.000Z'
	})
})

test('greenhouse: asks for content only with descriptions, and unescapes it', async () => {
	const plain = client()
	const withoutContent = await greenhouse.listJobs('feverup', plain, { descriptions: false })
	assert.deepEqual(plain.requested, [LIST_URL])
	assert.ok(withoutContent.every(job => job.description === null))

	const described = client()
	const withContent = await greenhouse.listJobs('feverup', described, { descriptions: true })
	assert.deepEqual(described.requested, [CONTENT_URL])
	for (const job of withContent) {
		assert.match(job.description ?? '', /<p>/)
		assert.doesNotMatch(job.description ?? '', /&lt;/)
	}
})

test('greenhouse: the work mode is always UNKNOWN', async () => {
	const jobs = await greenhouse.listJobs('feverup', client(), { descriptions: false })
	// Even "Remote Spain": Greenhouse has no work-mode field, so the rules read the place instead.
	assert.equal(jobs[1].places[0].text, 'Remote Spain')
	assert.ok(jobs.every(job => job.workMode === 'UNKNOWN'))
})

test('greenhouse: a body without jobs is an error', async () => {
	await assert.rejects(greenhouse.listJobs('feverup', fakeClient({ [LIST_URL]: '{}' }), { descriptions: false }))
})
