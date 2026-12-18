import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fakeClient } from '@scraper/ats/fake-client'
import { itemsOf, teamtailor } from '@scraper/ats/teamtailor'

// Q-Tech's feed on 2026-12-18, trimmed to four items: a remote Go job in Barcelona (its second office, with only a
// name and a street, added by hand), a hybrid AI job with no location (its description moved into CDATA by hand),
// an IT director with remoteStatus "none" and an on-site CCTV technician.
const rss = readFileSync('scraper/fixtures/teamtailor.rss', 'utf8')
const URL = 'https://qtech.teamtailor.com/jobs.rss'

async function listOf(body: string) {
	return teamtailor.listJobs('qtech', fakeClient({ [URL]: body }), { descriptions: true })
}

async function jobs() {
	const list = await listOf(rss)
	const byId = (id: string) => {
		const job = list.find(job => job.id === id)
		assert.ok(job, id)
		return job
	}
	return { list, byId }
}

test('teamtailor: reads items, unescapes the description and maps remoteStatus', async () => {
	const { list, byId } = await jobs()
	assert.equal(list.length, 4)
	const go = byId('6d14f856-a32c-455f-be05-3bcfd9db6a9d')
	assert.equal(go.title, 'SW Engineer - Kubernetes & Golang')
	assert.equal(go.url, 'https://qtech.teamtailor.com/jobs/8811635-sw-engineer-kubernetes-golang')
	assert.equal(go.company, 'Q-Tech')
	assert.equal(go.publishedAt, '2026-11-30T09:04:04.000Z')
	assert.equal(go.salary, null)
	assert.ok(go.description?.startsWith('<p>Desde <strong>Q-tech</strong>'))
	assert.ok(!go.description?.includes('&lt;'))
	assert.ok(byId('9d4738ad-46dd-4293-9ed6-932b36684bf9').description?.startsWith('<p>¿Te pasas el día'))

	assert.equal(go.workMode, 'REMOTE')
	assert.equal(byId('9d4738ad-46dd-4293-9ed6-932b36684bf9').workMode, 'HYBRID')
	assert.equal(byId('bb7c68de-dd74-4ef5-a007-e1d6fdbc3087').workMode, 'ONSITE')
	assert.equal(byId('0649ff80-2209-46db-96a1-c88ce1d406a5').workMode, 'UNKNOWN')
	const [temporary] = await listOf(rss.replace('<remoteStatus>fully</remoteStatus>', '<remoteStatus>temporary</remoteStatus>'))
	assert.equal(temporary.workMode, 'UNKNOWN')
})

test('teamtailor: each location is a place, without the street', async () => {
	const { list, byId } = await jobs()
	assert.deepEqual(byId('6d14f856-a32c-455f-be05-3bcfd9db6a9d').places, [
		{ text: 'Barcelona, 08037, Spain', countryCode: null },
		{ text: 'Madrid HQ', countryCode: null }
	])
	assert.deepEqual(byId('9d4738ad-46dd-4293-9ed6-932b36684bf9').places, [])
	const texts = list.flatMap(job => job.places.map(place => place.text))
	assert.ok(texts.every(text => !text.includes('Mallorca') && !text.includes('Castellana')))
})

test('teamtailor: an HTML page is an error', async () => {
	await assert.rejects(listOf('<!DOCTYPE html><html><body>Not found</body></html>'), /did not answer RSS/)
})

test('teamtailor: itemsOf reads CDATA as it is and a missing tag as empty', () => {
	const [item] = itemsOf('<rss><channel><item><title>A &amp; B</title><description><![CDATA[<p>a &amp; b</p>]]></description></item></channel></rss>')
	assert.equal(item.title, 'A & B')
	assert.equal(item.description, '<p>a &amp; b</p>')
	assert.equal(item.guid, '')
	assert.deepEqual(item.locations, [])
})
