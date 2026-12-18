import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/workable.json'
import { fakeClient } from '@scraper/ats/fake-client'
import { workable } from '@scraper/ats/workable'

// Frontiers Media's account on 2026-12-18, asked with ?details=true and trimmed to three jobs: a support job listed
// in London and in Madrid (Workable sends one entry per place), a full-stack engineer in Madrid whose remote flag
// was set by hand, and a publishing job in Shanghai and Beijing.
const LIST_URL = 'https://www.workable.com/api/accounts/frontiersmedia'
const DETAILS_URL = `${LIST_URL}?details=true`
// Without ?details=true the jobs come without their description (JSON.stringify leaves out an undefined key).
const plainBody = { ...body, jobs: body.jobs.map(job => ({ ...job, description: undefined })) }

const client = () => fakeClient({ [LIST_URL]: JSON.stringify(plainBody), [DETAILS_URL]: JSON.stringify(body) })

async function jobs() {
	const list = await workable.listJobs('frontiersmedia', client(), { descriptions: false })
	const byCode = (code: string) => {
		const job = list.find(job => job.id === code)
		assert.ok(job, code)
		return job
	}
	return { list, byCode }
}

test('workable: maps id, title, url, company and date', async () => {
	const job = (await jobs()).byCode('4E62D2F7DE')
	assert.equal(job.title, 'Senior Full-Stack Engineer - .NET, Vue.js and Cursor')
	assert.equal(job.url, 'https://apply.workable.com/j/4E62D2F7DE')
	assert.equal(job.company, 'Frontiers Media')
	assert.equal(job.publishedAt, '2026-09-03T00:00:00.000Z')
})

test('workable: uses the documented endpoint, with details only for descriptions', async () => {
	const plain = client()
	const listed = await workable.listJobs('frontiersmedia', plain, { descriptions: false })
	assert.deepEqual(plain.requested, [LIST_URL])
	assert.ok(listed.every(job => job.description === null))

	const detailed = client()
	const described = await workable.listJobs('frontiersmedia', detailed, { descriptions: true })
	assert.deepEqual(detailed.requested, [DETAILS_URL])
	assert.ok(described.every(job => (job.description ?? '').length > 0))
})

test('workable: telecommuting is remote, and locations are places', async () => {
	const { byCode } = await jobs()
	const engineer = byCode('4E62D2F7DE')
	assert.equal(engineer.workMode, 'REMOTE')
	assert.deepEqual(engineer.places, [{ text: 'Madrid, Community of Madrid, Spain', countryCode: 'ES' }])
	assert.equal(byCode('8CF4E49655').workMode, 'UNKNOWN')
})

test('workable: a job listed once per place is one job with every place', async () => {
	const { list, byCode } = await jobs()
	assert.equal(list.length, 3)
	assert.deepEqual(byCode('4C6AB32EA7').places, [
		{ text: 'London, England, United Kingdom', countryCode: 'GB' },
		{ text: 'Madrid, Community of Madrid, Spain', countryCode: 'ES' }
	])
})

test('workable: a job without locations takes its own city, state and country', async () => {
	const [first] = body.jobs
	const bare = { ...body, jobs: [{ ...first, locations: [], city: 'Madrid', state: 'Community of Madrid', country: 'Spain' }] }
	const [job] = await workable.listJobs('frontiersmedia', fakeClient({ [LIST_URL]: JSON.stringify(bare) }), { descriptions: false })
	assert.deepEqual(job.places, [{ text: 'Madrid, Community of Madrid, Spain' }])
})
