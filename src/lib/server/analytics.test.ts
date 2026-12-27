import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReport, TokenError, toPeriod } from '@lib/server/analytics'

const NOW = Date.parse('2026-12-27T16:20:00Z')

/** Vercel's API: answers each query with the rows for its `by`, and the shared links apart from it. */
function fakeVercel(rows: Record<string, object[]>) {
	const requests: { url: URL; headers: Headers }[] = []
	const fetch: typeof globalThis.fetch = async (input, init) => {
		const url = new URL(String(input))
		requests.push({ url, headers: new Headers(init?.headers) })
		return Response.json({ version: 1, query: {}, data: rows[url.searchParams.get('by') ?? ''] ?? [] })
	}
	return { fetch, requests }
}

const visits = (visitors: number, pageviews = visitors) => ({ visitors, pageviews })

test('readReport: the totals, the timeline, and each list from most to fewest visitors', async () => {
	const { fetch } = fakeVercel({
		environment: [{ environment: 'production', ...visits(38, 163) }],
		day: [{ timestamp: '2026-12-26T00:00:00.000Z', ...visits(6, 22) }],
		country: [
			{ country: 'MX', ...visits(5) },
			{ country: 'ES', ...visits(30) },
			{ country: 'IL', ...visits(0) }
		],
		referrerHostname: [
			// Vercel sends the source with the first page only: whoever opens a second one is here too.
			{ referrerHostname: '', ...visits(37) },
			{ referrerHostname: 'www.linkedin.com', ...visits(4) },
			{ referrerHostname: 'google.com', ...visits(2) },
			{ referrerHostname: 'com.linkedin.android', ...visits(5) },
			{ referrerHostname: 'lnkd.in', ...visits(2) },
			{ referrerHostname: 'linkedin.com', ...visits(1) },
			{ referrerHostname: 'com.google.android.googlequicksearchbox', ...visits(1) },
			{ referrerHostname: 'www.google.es', ...visits(1) },
			{ referrerHostname: 'notlinkedin.com', ...visits(1) }
		],
		requestPath: [
			{ requestPath: '/ref/whatsapp', ...visits(4) },
			{ requestPath: '/ref/linkedin', ...visits(17) },
			// What Vercel adds up past the limit.
			{ requestPath: 'Others', ...visits(3) }
		]
	})
	assert.deepEqual(await readReport('token', '7d', { fetch, now: NOW }), {
		visitors: 38,
		pageviews: 163,
		unit: 'day',
		timeline: [{ at: '2026-12-26T00:00:00.000Z', visitors: 6, pageviews: 22 }],
		countries: [
			{ name: 'ES', visitors: 30 },
			{ name: 'MX', visitors: 5 }
		],
		sources: [
			{ name: '', visitors: 21 },
			{ name: 'LinkedIn', visitors: 12 },
			{ name: 'Google', visitors: 4 },
			{ name: 'notlinkedin.com', visitors: 1 }
		],
		refs: [
			{ name: 'linkedin', visitors: 17 },
			{ name: 'whatsapp', visitors: 4 }
		]
	})
})

test('readReport: asks for this project, each period from its start, with the token only in its header', async () => {
	const starts = { '24h': '2026-12-26T17:00:00.000Z', '7d': '2026-12-21T00:00:00.000Z', '30d': '2026-11-28T00:00:00.000Z' } as const
	for (const period of ['24h', '7d', '30d'] as const) {
		const { fetch, requests } = fakeVercel({})
		await readReport('secret-token', period, { fetch, now: NOW })
		assert.equal(requests.length, 5)
		for (const { url, headers } of requests) {
			assert.equal(url.origin + url.pathname, 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate')
			assert.equal(url.searchParams.get('projectId'), 'beacon')
			assert.equal(url.searchParams.get('slug'), 'samuel-cobas-projects')
			assert.equal(url.searchParams.get('since'), starts[period])
			assert.equal(url.searchParams.get('until'), '2026-12-27T16:20:00.000Z')
			assert.equal(headers.get('authorization'), 'Bearer secret-token')
			assert.ok(!url.href.includes('secret-token'))
		}
		const links = requests.find(({ url }) => url.searchParams.get('by') === 'requestPath')
		assert.equal(links?.url.searchParams.get('filter'), "startswith(requestPath, '/ref/')")
	}
})

test('readReport: since the post asks from its day, never past the month Vercel keeps, and for nothing before it', async () => {
	async function sinceAt(now: string) {
		const { fetch, requests } = fakeVercel({})
		const report = await readReport('token', 'post', { fetch, now: Date.parse(now) })
		assert.equal(report.visitors, 0)
		assert.equal(report.unit, 'day')
		return requests[0]?.url.searchParams.get('since')
	}
	assert.equal(await sinceAt('2026-12-28T23:59:59Z'), undefined)
	assert.equal(await sinceAt('2026-12-29T09:00:00Z'), '2026-12-29T00:00:00.000Z')
	assert.equal(await sinceAt('2027-01-15T09:00:00Z'), '2026-12-29T00:00:00.000Z')
	assert.equal(await sinceAt('2027-02-10T09:00:00Z'), '2027-01-12T00:00:00.000Z')
})

test('readReport: a period with no visits is zeros and empty lists', async () => {
	const { fetch } = fakeVercel({})
	assert.deepEqual(await readReport('token', '24h', { fetch, now: NOW }), {
		visitors: 0,
		pageviews: 0,
		unit: 'hour',
		timeline: [],
		countries: [],
		sources: [],
		refs: []
	})
})

test('readReport: says when the token no longer works, and fails on anything else, never with the token', async () => {
	const answer = (response: () => Response) => readReport('secret-token', '7d', { fetch: async () => response(), now: NOW })
	for (const status of [401, 403]) await assert.rejects(answer(() => new Response('{}', { status })), TokenError)
	for (const response of [() => new Response('{}', { status: 500 }), () => Response.json({ data: [{ visitors: 'many' }] }), () => new Response('<html>')]) {
		await assert.rejects(answer(response), (error: Error) => !(error instanceof TokenError) && !String(error).includes('secret-token'))
	}
})

test('readReport: no row for visits of unknown source when every visitor has one', async () => {
	const { fetch } = fakeVercel({
		environment: [{ environment: 'production', ...visits(2, 5) }],
		referrerHostname: [
			{ referrerHostname: '', ...visits(2) },
			{ referrerHostname: 'linkedin.com', ...visits(2) },
			{ referrerHostname: 'google.com', ...visits(1) }
		]
	})
	assert.deepEqual((await readReport('token', '7d', { fetch, now: NOW })).sources, [
		{ name: 'LinkedIn', visitors: 2 },
		{ name: 'Google', visitors: 1 }
	])
})

test('toPeriod: 7 days unless the URL names another', () => {
	assert.equal(toPeriod('24h'), '24h')
	assert.equal(toPeriod('30d'), '30d')
	assert.equal(toPeriod('post'), 'post')
	for (const value of [undefined, '', '1y', ['24h', '30d']]) assert.equal(toPeriod(value), '7d')
})
