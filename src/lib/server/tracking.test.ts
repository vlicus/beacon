import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { createSessionDb, setSessionHint, type CookieStore } from '@lib/server/session'
import { handleDeleteAccount, handleTracking } from '@lib/server/tracking'
import { SESSION_COOKIE } from '@lib/tracking'

const HOUR = 60 * 60 * 1000
const URL_TRACKING = 'http://x.test/api/tracking'
const OPENED = { source: 'himalayas', external_id: 'a', title: 'Dev', company: 'Acme', url: 'https://jobs.test/a', opened_at: '2026-01-01T00:00:00.000Z' }
const { opened_at: OPENED_AT, ...COPY } = OPENED
const ROW = { ...COPY, status: 'OPENED', created_at: OPENED_AT, updated_at: OPENED_AT }

const base64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

type Call = { method: string; url: URL; prefer: string; body: unknown }

/** A signed-in reader, unless `signedOut`. `answer` replies to the requests to the database. */
async function reader(answer: (call: Call) => Response, options: { signedOut?: boolean } = {}) {
	const jar = new Map<string, string>()
	const store: CookieStore = {
		getAll: () => [...jar].map(([name, value]) => ({ name, value })),
		set(name, value, cookie: { maxAge?: number } = {}) {
			if (cookie.maxAge === 0) jar.delete(name)
			else jar.set(name, value)
		}
	}
	const calls: Call[] = []
	const state = { authDown: false }
	const sessionKey = randomBytes(32)
	const token = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: 'user-a', email: 'ana@example.com', exp: Math.floor(Date.now() / 1000) + 3600, session_id: 'one' })}.${'s'.repeat(43)}`
	const client = () =>
		createSessionDb({ url: 'https://db.test', key: 'sb_publishable_test', sessionKey, secure: false, userAgent: null }, store, async (input, init) => {
			const request = new Request(input, init)
			const url = new URL(request.url)
			if (url.pathname.startsWith('/auth/')) {
				if (state.authDown) return Response.json({ message: 'unavailable' }, { status: 503 })
				if (url.pathname.endsWith('/user')) return Response.json({ id: 'user-a' })
				return Response.json({ access_token: token, refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user: { id: 'user-a' } })
			}
			let body: unknown
			const text = await request.text()
			if (text) body = JSON.parse(text)
			const call = { method: request.method, url, prefer: request.headers.get('prefer') ?? '', body }
			calls.push(call)
			return answer(call)
		})
	if (!options.signedOut) {
		await client().auth.signInWithOAuth({ provider: 'google' })
		await client().auth.exchangeCodeForSession('code')
	}
	setSessionHint(store, true, false)
	const send = (method: string, body?: unknown) => {
		const init: RequestInit = { method }
		if (typeof body === 'string') init.body = body
		else if (body) init.body = JSON.stringify(body)
		return handleTracking(new Request(URL_TRACKING, init), client(), store, false, 200)
	}
	return { jar, calls, state, send, deleteAccount: () => handleDeleteAccount(client(), store, false, 200) }
}

const noContent = () => new Response(null, { status: 204 })
const KEY = { source: 'himalayas', external_id: 'a' }
const REQUESTS: [string, unknown?][] = [['GET'], ['POST', { jobs: [OPENED] }], ['PATCH', { ...KEY, status: 'APPLIED' }], ['DELETE', KEY]]

test('signed out: 401, no query, and the hint cookie goes', async () => {
	for (const [method, body] of REQUESTS) {
		const { send, calls, jar } = await reader(noContent, { signedOut: true })
		const response = await send(method, body)
		assert.equal(response.status, 401, method)
		assert.deepEqual(await response.json(), { error: 'signed_out' })
		assert.equal(response.headers.get('cache-control'), 'private, no-store')
		assert.equal(calls.length, 0)
		assert.ok(!jar.has(SESSION_COOKIE))
	}
	const { deleteAccount, calls } = await reader(noContent, { signedOut: true })
	assert.equal((await deleteAccount()).status, 401)
	assert.equal(calls.length, 0)
})

test('Supabase Auth down: 502, and the reader stays signed in', async () => {
	const { send, state, jar, deleteAccount } = await reader(noContent)
	state.authDown = true
	const before = [...jar.keys()]
	for (const response of [await send('GET'), await deleteAccount()]) {
		assert.equal(response.status, 502)
		assert.equal(response.headers.get('cache-control'), 'private, no-store')
	}
	assert.deepEqual([...jar.keys()], before)
	// supabase-js keeps retrying for 25 s: answer, so the test process can end.
	state.authDown = false
})

test('GET: the email and the jobs, never cached', async () => {
	const { send } = await reader(() => Response.json([ROW]))
	const response = await send('GET')
	assert.equal(response.status, 200)
	assert.equal(response.headers.get('cache-control'), 'private, no-store')
	assert.deepEqual(await response.json(), { email: 'ana@example.com', jobs: [ROW] })
})

test('GET: reads past the 1000 rows PostgREST gives at once', async () => {
	const { send, calls } = await reader(({ url }) => {
		let length = 5
		if (url.searchParams.get('offset') === '0') length = 1000
		return Response.json(Array.from({ length }, (_, index) => ({ ...ROW, external_id: `${url.searchParams.get('offset')}-${index}` })))
	})
	const { jobs } = await (await send('GET')).json()
	assert.equal(jobs.length, 1005)
	assert.equal(calls.length, 2)
	assert.match(calls[0].url.searchParams.get('order') ?? '', /source.*external_id/)
})

test('POST: adds the jobs and leaves the ones already tracked as they are', async () => {
	const { send, calls } = await reader(() => new Response(null, { status: 201 }))
	const future = new Date(Date.now() + 10 * HOUR).toISOString()
	const response = await send('POST', { jobs: [OPENED, { ...OPENED, external_id: 'b', opened_at: future }] })
	assert.equal(response.status, 204)
	assert.equal(calls[0].url.searchParams.get('on_conflict'), 'user_id,source,external_id')
	assert.match(calls[0].prefer, /resolution=ignore-duplicates/)
	const [first, second] = calls[0].body as Record<string, string>[]
	assert.deepEqual(first, { ...COPY, created_at: OPENED_AT, updated_at: OPENED_AT })
	assert.ok(Date.parse(second.created_at) <= Date.now())
})

test('POST, PATCH and DELETE: a bad body is a 400 and never reaches the database', async () => {
	const many = Array.from({ length: 201 }, (_, index) => ({ ...OPENED, external_id: String(index) }))
	const bad: [string, unknown][] = [
		['POST', { jobs: [] }],
		['POST', { jobs: many }],
		['POST', '{'],
		['POST', { jobs: [{ ...OPENED, url: 'http://jobs.test/a' }] }],
		['PATCH', { ...KEY, status: 'REJECTED' }],
		['DELETE', { source: 'himalayas' }]
	]
	const { send, calls } = await reader(noContent)
	for (const [method, body] of bad) {
		const response = await send(method, body)
		assert.equal(response.status, 400, method)
		assert.deepEqual(await response.json(), { error: 'invalid' })
	}
	assert.equal(calls.length, 0)
})

test('PATCH: changes the status of that job only', async () => {
	const { send, calls } = await reader(noContent)
	assert.equal((await send('PATCH', { ...KEY, status: 'APPLIED' })).status, 204)
	assert.equal(calls[0].method, 'PATCH')
	assert.equal(calls[0].url.searchParams.get('source'), 'eq.himalayas')
	assert.equal(calls[0].url.searchParams.get('external_id'), 'eq.a')
	assert.deepEqual(Object.keys(calls[0].body as object).sort(), ['status', 'updated_at'])
})

test('DELETE: removes that job only', async () => {
	const { send, calls } = await reader(noContent)
	assert.equal((await send('DELETE', KEY)).status, 204)
	assert.equal(calls[0].method, 'DELETE')
	assert.equal(calls[0].url.searchParams.get('external_id'), 'eq.a')
})

test('the 2000 jobs limit is a 409, and any other database error a 502', async () => {
	const full = await reader(() => Response.json({ code: 'P0001', message: 'tracked_jobs_limit' }, { status: 400 }))
	const limited = await full.send('POST', { jobs: [OPENED] })
	assert.equal(limited.status, 409)
	assert.deepEqual(await limited.json(), { error: 'limit' })
	const broken = await reader(() => Response.json({ code: 'XX000', message: 'boom' }, { status: 500 }))
	assert.equal((await broken.send('POST', { jobs: [OPENED] })).status, 502)
})

test('deleting the account signs the reader out only once it is gone', async () => {
	const gone = await reader(noContent)
	assert.equal((await gone.deleteAccount()).status, 204)
	assert.equal(gone.calls[0].url.pathname, '/rest/v1/rpc/delete_own_account')
	assert.equal(gone.jar.size, 0)

	const kept = await reader(() => Response.json({ message: 'boom' }, { status: 500 }))
	const before = kept.jar.size
	assert.equal((await kept.deleteAccount()).status, 502)
	assert.equal(kept.jar.size, before)
})
