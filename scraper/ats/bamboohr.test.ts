import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/bamboohr.json'
import detail from '@scraper/fixtures/bamboohr-detail.json'
import { bamboohr } from '@scraper/ats/bamboohr'
import { BoardNotFoundError } from '@scraper/ats/board'
import { fakeClient } from '@scraper/ats/fake-client'

// Safran SED's board on 2026-12-18, trimmed to four jobs: two hybrid in Granada, one with locationType '0' and a
// remote one placed only by atsLocation. The detail is the AI/ML engineer's (1155), without the application form.
const URL = 'https://safransed.bamboohr.com/careers/list'
const DETAIL_URL = 'https://safransed.bamboohr.com/careers/1155/detail'

async function listOf(result: unknown[]) {
	return bamboohr.listJobs('safransed', fakeClient({ [URL]: JSON.stringify({ meta: {}, result }) }), { descriptions: false })
}

async function jobs() {
	const list = await listOf(body.result)
	const byId = (id: string) => {
		const job = list.find(job => job.id === id)
		assert.ok(job, id)
		return job
	}
	return { list, byId }
}

test('bamboohr: a redirect to bamboohr.com means the board is gone', async () => {
	const client = fakeClient({ [URL]: '<!DOCTYPE html><html></html>' }, { [URL]: 'https://www.bamboohr.com/' })
	await assert.rejects(bamboohr.listJobs('safransed', client, { descriptions: false }), BoardNotFoundError)
})

test('bamboohr: maps id, title, url and places', async () => {
	const { list, byId } = await jobs()
	assert.equal(list.length, 4)
	const job = byId('1155')
	assert.equal(job.title, 'AI/ML Engineer specialized in Computer Vision for Embedded Systems (Edge AI)')
	assert.equal(job.url, 'https://safransed.bamboohr.com/careers/1155')
	assert.equal(job.company, null)
	assert.equal(job.description, null)
	assert.equal(job.salary, null)
	assert.deepEqual(job.places, [{ text: 'GRANADA, Spain', countryCode: null }])
	assert.deepEqual(byId('1102').places, [{ text: 'Washington, District of Columbia, United States', countryCode: null }])
})

test('bamboohr: locationType 1 and 2, and 0 is UNKNOWN', async () => {
	const { byId } = await jobs()
	assert.equal(byId('1102').workMode, 'REMOTE')
	assert.equal(byId('601').workMode, 'HYBRID')
	assert.equal(byId('586').workMode, 'UNKNOWN')
	const [remote] = await listOf([{ ...body.result[1], isRemote: true }])
	assert.equal(remote.workMode, 'REMOTE')
})

test('bamboohr: describeJob adds the description, date and postal code', async () => {
	const listed = (await jobs()).byId('1155')
	const client = fakeClient({ [DETAIL_URL]: JSON.stringify(detail) })
	assert.ok(bamboohr.describeJob)
	const job = await bamboohr.describeJob('safransed', listed, client)
	assert.deepEqual(client.requested, [DETAIL_URL])
	assert.equal(job.description, detail.result.jobOpening.description)
	assert.equal(job.publishedAt, '2026-10-29T00:00:00.000Z')
	assert.deepEqual(job.places, [{ text: 'GRANADA, 18014, Spain', countryCode: null }])
	assert.equal(job.workMode, 'HYBRID')
})
