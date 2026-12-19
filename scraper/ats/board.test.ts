import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import { BoardNotFoundError, createBoardClient, isoDate, joinPlace, parseJson, tooManyFailed, unescapeHtml, USER_AGENT } from '@scraper/ats/board'

type Answer = () => Response

/** A client whose fetch gives these answers in order. It records each request and each wait. */
function clientWith(answers: Answer[]) {
	const requests: { url: string; headers: Headers }[] = []
	const waits: number[] = []
	const fetch = async (url: string | URL | Request, init?: RequestInit) => {
		requests.push({ url: String(url), headers: new Headers(init?.headers) })
		const answer = answers.shift()
		if (!answer) throw new Error('the fake fetch ran out of answers')
		return answer()
	}
	const sleep = async (ms: number) => {
		waits.push(ms)
	}
	const client = createBoardClient({ fetch: fetch as typeof globalThis.fetch, sleep })
	return { client, requests, waits }
}

const ok =
	(body = '{}'): Answer =>
	() =>
		new Response(body, { status: 200 })
const status =
	(code: number, headers: Record<string, string> = {}): Answer =>
	() =>
		new Response('', { status: code, headers })

test('client: waits a second between requests, not before the first', async () => {
	const { client, waits } = clientWith([ok(), ok()])
	await client.get('https://a.test/1')
	assert.deepEqual(waits, [])
	await client.get('https://a.test/2')
	assert.deepEqual(waits, [1000])
})

test('client: sends the Beacon user agent', async () => {
	const { client, requests } = clientWith([ok('{"jobs":[]}')])
	const answer = await client.get('https://a.test/jobs')
	assert.equal(requests[0].headers.get('user-agent'), USER_AGENT)
	assert.match(requests[0].headers.get('accept') ?? '', /application\/json/)
	assert.equal(answer.text, '{"jobs":[]}')
	assert.equal(answer.url, 'https://a.test/jobs')
})

test('client: waits for Retry-After on a 429, then retries', async () => {
	const { client, requests, waits } = clientWith([status(429, { 'Retry-After': '7' }), ok()])
	await client.get('https://a.test/jobs')
	assert.deepEqual(waits, [7000])
	assert.equal(requests.length, 2)
})

test('client: an unreadable Retry-After waits a minute, and a long one 5 minutes', async () => {
	const httpDate = clientWith([status(429, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }), ok()])
	await httpDate.client.get('https://a.test/jobs')
	assert.deepEqual(httpDate.waits, [60_000])

	const long = clientWith([status(429, { 'Retry-After': '9999' }), ok()])
	await long.client.get('https://a.test/jobs')
	assert.deepEqual(long.waits, [300_000])
})

test('client: gives up after two retries', async () => {
	const { client, requests } = clientWith([status(429), status(429), status(429), ok()])
	await assert.rejects(client.get('https://a.test/jobs'), /429/)
	assert.equal(requests.length, 3)
})

test('client: 404 and 410 mean the board is gone', async () => {
	const { client } = clientWith([status(404), status(410)])
	await assert.rejects(client.get('https://a.test/gone'), BoardNotFoundError)
	await assert.rejects(client.get('https://a.test/gone'), BoardNotFoundError)
})

test('client: another error status fails with the URL', async () => {
	const { client } = clientWith([status(500)])
	await assert.rejects(client.get('https://a.test/jobs'), (error: Error) => {
		assert.ok(!(error instanceof BoardNotFoundError))
		assert.match(error.message, /https:\/\/a\.test\/jobs answered 500/)
		return true
	})
})

test('parseJson: an HTML page is an error, not an empty list', () => {
	const schema = z.object({ jobs: z.array(z.unknown()) })
	assert.throws(() => parseJson('<html><body>Not found</body></html>', schema, 'https://a.test/jobs'), /https:\/\/a\.test\/jobs/)
	// JSON without the list fails too.
	assert.throws(() => parseJson('{"error":"no board"}', schema, 'https://a.test/jobs'), /https:\/\/a\.test\/jobs/)
	assert.deepEqual(parseJson('{"jobs":[]}', schema, 'https://a.test/jobs'), { jobs: [] })
})

test('isoDate: a bad date is null', () => {
	assert.equal(isoDate('nope'), null)
	assert.equal(isoDate(null), null)
	assert.equal(isoDate(undefined), null)
	assert.equal(isoDate(1793010675602), new Date(1793010675602).toISOString())
	assert.equal(isoDate('2026-12-18T08:27:43Z'), '2026-12-18T08:27:43.000Z')
})

test('unescapeHtml: unescapes once', () => {
	assert.equal(unescapeHtml('&lt;p class=&quot;a&quot;&gt;Tom&#39;s &amp; Co&lt;/p&gt;'), `<p class="a">Tom's & Co</p>`)
	// An escaped entity stays an entity: a second pass would turn it into markup.
	assert.equal(unescapeHtml('&amp;lt;b&amp;gt;'), '&lt;b&gt;')
})

test('joinPlace: joins the parts once each, without empty ones', () => {
	assert.equal(joinPlace(['London', null, 'London', ' ', 'United Kingdom']), 'London, United Kingdom')
	assert.equal(joinPlace(['Madrid', 'madrid', '28001', 'ES']), 'Madrid, 28001, ES')
	assert.equal(joinPlace([null, undefined, '']), '')
})

test('tooManyFailed: more than one board in five', () => {
	assert.equal(tooManyFailed(1, 5), false)
	assert.equal(tooManyFailed(2, 5), true)
	assert.equal(tooManyFailed(0, 0), false)
})
