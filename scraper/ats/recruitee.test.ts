import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/recruitee.json'
import { fakeClient } from '@scraper/ats/fake-client'
import { recruitee } from '@scraper/ats/recruitee'

// Tether's board on 2026-12-18, trimmed to four offers: a cryptographer remote in Madrid, two hybrid finance jobs in
// London (the first with a salary added by hand) and developer relations remote in Lisbon. The fifth, an internal
// copy of the first, was added by hand.
const URL = 'https://tether.recruitee.com/api/offers/'

async function listOf(offers: unknown[]) {
	return recruitee.listJobs('tether', fakeClient({ [URL]: JSON.stringify({ offers }) }), { descriptions: false })
}

async function jobs() {
	const list = await listOf(body.offers)
	const byId = (id: string) => {
		const job = list.find(job => job.id === id)
		assert.ok(job, id)
		return job
	}
	return { list, byId }
}

test('recruitee: maps id, title, url, company, places and description', async () => {
	const job = (await jobs()).byId('2874968')
	const [raw] = body.offers
	assert.equal(job.title, raw.title)
	assert.equal(job.url, raw.careers_url)
	assert.equal(job.company, 'Tether Operations Limited')
	assert.deepEqual(job.places, [{ text: 'Madrid, Comunidad de Madrid, Spain', countryCode: 'ES' }])
	assert.equal(job.description, raw.description + raw.requirements)
})

test('recruitee: the flags give the work mode', async () => {
	const { byId } = await jobs()
	assert.equal(byId('2874968').workMode, 'REMOTE')
	assert.equal(byId('2625267').workMode, 'HYBRID')
	const [raw] = body.offers
	const [onSite, none] = await listOf([
		{ ...raw, id: 10, remote: false, hybrid: false, on_site: true },
		{ ...raw, id: 11, remote: false, hybrid: false, on_site: false }
	])
	assert.equal(onSite.workMode, 'ONSITE')
	assert.equal(none.workMode, 'UNKNOWN')
})

test('recruitee: a salary given as text is read as numbers', async () => {
	const { byId } = await jobs()
	assert.deepEqual(byId('2625267').salary, { min: 50000, max: 70000, currency: 'EUR', period: 'year' })
	assert.equal(byId('2874968').salary, null)
})

test('recruitee: the publication date becomes ISO', async () => {
	assert.equal((await jobs()).byId('2880163').publishedAt, '2026-12-18T08:27:43.000Z')
})

test('recruitee: drops offers that are not published', async () => {
	const { list } = await jobs()
	assert.equal(list.length, 4)
	assert.ok(list.every(job => job.id !== '1'))
})
