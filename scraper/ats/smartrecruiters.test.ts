import assert from 'node:assert/strict'
import { test } from 'node:test'
import detail from '@scraper/fixtures/smartrecruiters-detail.json'
import body from '@scraper/fixtures/smartrecruiters.json'
import { isEligible } from '@scraper/ats/eligible'
import { fakeClient } from '@scraper/ats/fake-client'
import { smartrecruiters } from '@scraper/ats/smartrecruiters'

// Inetum's board on 2026-12-18, trimmed to five postings: a Java architect in Bilbao (hybrid), a GRC consultant in
// Madrid (hybrid), a CyberArk technician remote in Madrid, a Scrum Master in Toulouse and a cloud consultant remote
// in Bucharest. The detail file is the first one's.
const POSTINGS = 'https://api.smartrecruiters.com/v1/companies/Inetum2/postings'
const page = (offset: number) => `${POSTINGS}?limit=100&offset=${offset}`

/** A client that answers every page with the fixture's postings and the given totalFound. */
function pagedClient(totalFound: number, pages: number) {
	const bodies: Record<string, string> = {}
	for (let index = 0; index < pages; index++) bodies[page(index * 100)] = JSON.stringify({ ...body, offset: index * 100, totalFound })
	return fakeClient(bodies)
}

async function jobs() {
	const list = await smartrecruiters.listJobs('Inetum2', fakeClient({ [page(0)]: JSON.stringify(body) }), { descriptions: false })
	return (id: string) => {
		const job = list.find(job => job.id === id)
		assert.ok(job, id)
		return job
	}
}

test('smartrecruiters: maps id, name, url, company, place and date', async () => {
	const job = (await jobs())('744000167852255')
	assert.deepEqual(job, {
		id: '744000167852255',
		title: 'Arquitecto/a Java',
		url: 'https://jobs.smartrecruiters.com/Inetum2/744000167852255',
		company: 'Inetum',
		places: [{ text: 'Bilbao, PV', countryCode: 'ES' }],
		workMode: 'HYBRID',
		description: null,
		salary: null,
		publishedAt: '2026-12-18T10:36:06.882Z'
	})
})

test('smartrecruiters: pages by 100 until totalFound', async () => {
	const client = pagedClient(250, 3)
	const list = await smartrecruiters.listJobs('Inetum2', client, { descriptions: false })
	assert.deepEqual(client.requested, [page(0), page(100), page(200)])
	assert.equal(list.length, 15)
})

test('smartrecruiters: stops after 20 pages', async () => {
	// The client has no page 21: asking for it would fail the board.
	const client = pagedClient(5000, 20)
	await smartrecruiters.listJobs('Inetum2', client, { descriptions: false })
	assert.equal(client.requested.length, 20)
})

test('smartrecruiters: remote and hybrid flags, else UNKNOWN', async () => {
	const job = await jobs()
	assert.equal(job('744000167094210').workMode, 'REMOTE')
	assert.equal(job('744000167852255').workMode, 'HYBRID')
	assert.equal(job('744000167911429').workMode, 'UNKNOWN')
})

test('smartrecruiters: remote in Spain by its flags is eligible', async () => {
	// A remote posting that names only the country, as some boards do.
	const remote = { ...body.content[2], name: 'Desarrollador/a Java', location: { country: 'es', remote: true, hybrid: false } }
	const client = fakeClient({ [page(0)]: JSON.stringify({ ...body, totalFound: 1, content: [remote] }) })
	const [job] = await smartrecruiters.listJobs('Inetum2', client, { descriptions: false })
	assert.deepEqual(job.places, [{ text: '', countryCode: 'ES' }])
	assert.equal(isEligible(job), true)
})

test('smartrecruiters: describeJob joins the ad sections and takes the posting url', async () => {
	const [listed] = await smartrecruiters.listJobs('Inetum2', fakeClient({ [page(0)]: JSON.stringify(body) }), { descriptions: false })
	const client = fakeClient({ [`${POSTINGS}/744000167852255`]: JSON.stringify(detail) })
	assert.ok(smartrecruiters.describeJob)
	const job = await smartrecruiters.describeJob('Inetum2', listed, client)
	const { companyDescription, jobDescription, qualifications, additionalInformation } = detail.jobAd.sections
	const expected = [companyDescription, jobDescription, qualifications, additionalInformation]
		.map(section => `<h3>${section.title}</h3>${section.text}`)
		.join('')
	assert.equal(job.description, expected)
	assert.equal(job.url, detail.postingUrl)
	assert.equal(job.title, listed.title)
})
