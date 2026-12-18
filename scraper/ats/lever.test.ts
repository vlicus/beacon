import assert from 'node:assert/strict'
import { test } from 'node:test'
import body from '@scraper/fixtures/lever.json'
import { fakeClient } from '@scraper/ats/fake-client'
import { lever } from '@scraper/ats/lever'

// Welocalize's board on 2026-12-18, trimmed to six postings: Catalan in Spain (one place, hourly pay), Afrikaans
// (four places), a yearly salary in the UK, hybrid in Greece, on-site in India, and an unspecified one in
// Singapore whose one-time payment was added by hand.
const URL = 'https://api.lever.co/v0/postings/weloglobal?mode=json'

async function jobs() {
	const list = await lever.listJobs('weloglobal', fakeClient({ [URL]: JSON.stringify(body) }), { descriptions: false })
	return (prefix: string) => {
		const job = list.find(job => job.id.startsWith(prefix))
		assert.ok(job, prefix)
		return job
	}
}

test('lever: maps id, title, url and date, and joins the description with its lists', async () => {
	const job = (await jobs())('ab851bbe')
	const raw = body[0]
	assert.equal(job.id, raw.id)
	assert.equal(job.title, raw.text)
	assert.equal(job.url, raw.hostedUrl)
	assert.equal(job.company, null)
	assert.equal(job.publishedAt, new Date(raw.createdAt).toISOString())
	assert.ok(job.description?.startsWith(raw.description))
	assert.ok(job.description?.includes(`<h3>${raw.lists[0].text}</h3>${raw.lists[0].content}`))
})

test('lever: workplaceType gives the work mode, unspecified is UNKNOWN', async () => {
	const job = await jobs()
	assert.equal(job('ab851bbe').workMode, 'REMOTE')
	assert.equal(job('328fc759').workMode, 'HYBRID')
	assert.equal(job('0628962f').workMode, 'ONSITE')
	assert.equal(job('f537fb6f').workMode, 'UNKNOWN')
})

test('lever: the country code goes only on a single place', async () => {
	const job = await jobs()
	assert.deepEqual(job('ab851bbe').places, [{ text: 'Spain', countryCode: 'ES' }])
	// Lever's country is the first place's; with several it would pin "Remote - Europe" to South Africa.
	assert.deepEqual(job('ea42356e').places, [{ text: 'South Africa' }, { text: 'Remote, Worldwide' }, { text: 'Remote - Europe' }, { text: 'Remote' }])
})

test('lever: a yearly salary range, and none for a one-time payment', async () => {
	const job = await jobs()
	assert.deepEqual(job('4a16e3ab').salary, { min: 31850, max: 31850, currency: 'EUR', period: 'year' })
	assert.deepEqual(job('ab851bbe').salary, { min: 21.9, max: 21.9, currency: 'USD', period: 'hour' })
	assert.equal(job('f537fb6f').salary, null)
})
