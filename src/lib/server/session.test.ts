import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { createSessionDb, forgetSession, readUser, setSessionHint, type CookieStore } from '@lib/server/session'
import { SESSION_COOKIE } from '@lib/tracking'

const DAY = 24 * 60 * 60 * 1000
const CHROME_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36'
const FIREFOX_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:150.0) Gecko/20100101 Firefox/150.0'
const CHROME_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36'
const EDGE_WINDOWS = `${CHROME_WINDOWS} Edg/146.0.0.0`

type Options = { httpOnly?: boolean; sameSite?: string; secure?: boolean; path?: string; maxAge?: number }

/** A browser's cookies: what a response sets, the next request sends. */
function cookieJar() {
	const jar = new Map<string, { value: string; options: Options }>()
	const store: CookieStore = {
		getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
		set(name, value, options: Options = {}) {
			if (options.maxAge === 0) jar.delete(name)
			else jar.set(name, { value, options })
		}
	}
	return { jar, store }
}

const base64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

function accessToken(expiresAt: number, sessionId: string) {
	const claims = { sub: 'user-a', email: 'ana@example.com', exp: Math.floor(expiresAt / 1000), session_id: sessionId, user_metadata: { name: 'Ana Pérez' } }
	return `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64(claims)}.${'s'.repeat(43)}`
}

type Reply = 'ok' | 'down' | '503' | 'gone'

/** A browser signed in with Google against a fake Supabase. `start.expired`: its first access token is already old. */
async function signedIn(start: { expired?: boolean; filler?: string; secure?: boolean } = {}) {
	const { jar, store } = cookieJar()
	const state = { reply: 'ok' as Reply, now: Date.now(), userAgent: CHROME_WINDOWS as string | null, key: randomBytes(32), requests: 0, sessionId: 'one', filler: start.filler ?? '' }
	const user = { id: 'user-a', email: 'ana@example.com', user_metadata: { name: 'Ana Pérez' } }
	const fakeFetch: typeof fetch = async (input, init) => {
		state.requests++
		const url = new URL(new Request(input, init).url)
		if (state.reply === 'down') throw new TypeError('fetch failed')
		if (state.reply === '503') return Response.json({ message: 'unavailable' }, { status: 503 })
		if (url.pathname.endsWith('/user')) return Response.json(user)
		if (state.reply === 'gone') return Response.json({ code: 'refresh_token_not_found', message: 'gone' }, { status: 400 })
		let expiresAt = Date.now() + 60 * 60 * 1000
		if (start.expired && url.searchParams.get('grant_type') === 'pkce') expiresAt = Date.now() - 1000
		return Response.json({
			access_token: accessToken(expiresAt, state.sessionId),
			refresh_token: `refresh-${state.requests}`,
			expires_in: 3600,
			expires_at: Math.floor(expiresAt / 1000),
			token_type: 'bearer',
			user: { ...user, filler: state.filler }
		})
	}
	/** One request: a new client, as in the routes. */
	const request = () =>
		createSessionDb(
			{ url: 'https://db.test', key: 'sb_publishable_test', sessionKey: state.key, secure: start.secure ?? false, userAgent: state.userAgent, now: () => state.now },
			store,
			fakeFetch
		)
	const login = async () => {
		await request().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: 'http://x.test/api/auth/callback' } })
		const { error } = await request().auth.exchangeCodeForSession('code')
		assert.equal(error, null)
	}
	await login()
	state.requests = 0
	const sessionCookies = () => [...jar.keys()].filter(name => /beacon-auth\.\d+$/.test(name))
	return { jar, store, state, request, login, sessionCookies }
}

test('the session cookie shows no email, name or token, and still names the reader to the server', async () => {
	const { jar, request } = await signedIn()
	const values = [...jar.values()].map(cookie => cookie.value)
	for (const text of [...values, ...values.map(value => Buffer.from(value, 'base64url').toString()), values.join('')]) {
		for (const secret of ['ana@example.com', 'Ana', 'refresh-', 'eyJ', 'access_token']) assert.ok(!text.includes(secret), secret)
	}
	assert.deepEqual(await readUser(request()), { id: 'user-a', email: 'ana@example.com' })
})

test('every login cookie is out of reach of scripts, and Secure with the __Host- prefix in production', async () => {
	for (const secure of [false, true]) {
		const { jar } = await signedIn({ secure })
		assert.ok(jar.size > 0)
		for (const [name, { options }] of jar) {
			assert.equal(options.httpOnly, true, name)
			assert.equal(options.sameSite, 'lax', name)
			assert.equal(options.path, '/', name)
			assert.equal(options.secure, secure, name)
			assert.equal(name.startsWith('__Host-'), secure, name)
		}
	}
})

test('a long session spans several cookies under the browser limit, and a shorter one leaves no old pieces', async () => {
	const { jar, state, request, login, sessionCookies } = await signedIn({ filler: 'x'.repeat(9000) })
	assert.ok(sessionCookies().length > 2)
	for (const [name, { value }] of jar) assert.ok(name.length + value.length < 4000, name)
	assert.ok(await readUser(request()))
	state.filler = ''
	await login()
	assert.equal(sessionCookies().length, 1)
	assert.ok(await readUser(request()))
})

test('no cookies: signed out, without asking Supabase', async () => {
	const { store } = cookieJar()
	let requests = 0
	const db = createSessionDb({ url: 'https://db.test', key: 'sb_publishable_test', sessionKey: randomBytes(32), secure: false, userAgent: null }, store, async () => {
		requests++
		return Response.json({})
	})
	assert.equal(await readUser(db), null)
	assert.equal(requests, 0)
})

test('a forged cookie, or one sealed with another key, is signed out and not an error', async () => {
	const forged = await signedIn()
	forged.store.set(forged.sessionCookies()[0], base64({ access_token: 'x' }))
	assert.equal(await readUser(forged.request()), null)

	const rotated = await signedIn()
	rotated.state.key = randomBytes(32)
	assert.equal(await readUser(rotated.request()), null)
})

test('a session ends after 14 days unused', async () => {
	const { state, request, sessionCookies } = await signedIn()
	state.now += 13 * DAY
	assert.ok(await readUser(request()))
	state.now += 2 * DAY
	assert.equal(await readUser(request()), null)
	assert.equal(sessionCookies().length, 0)
})

test('a session in use ends 30 days after the login, and a new login starts again', async () => {
	const { state, request, login } = await signedIn()
	// Each renewal counts as use.
	for (const day of [10, 10, 9]) {
		state.now += day * DAY
		const { error } = await request().auth.refreshSession()
		assert.equal(error, null)
	}
	assert.ok(await readUser(request()))
	state.now += 2 * DAY
	assert.equal(await readUser(request()), null)

	state.sessionId = 'two'
	await login()
	state.now += 13 * DAY
	assert.ok(await readUser(request()))
})

test('a cookie copied to another browser or system is signed out', async () => {
	for (const userAgent of [FIREFOX_WINDOWS, CHROME_MAC, EDGE_WINDOWS, null]) {
		const { state, request } = await signedIn()
		state.userAgent = userAgent
		assert.equal(await readUser(request()), null, String(userAgent))
	}
})

test('a browser update keeps the session', async () => {
	const { state, request } = await signedIn()
	state.userAgent = CHROME_WINDOWS.replace('146', '147')
	assert.ok(await readUser(request()))
})

test('Supabase down is not signed out: it throws in time and keeps the cookies', async () => {
	for (const reply of ['down', '503'] as const) {
		const { state, request, sessionCookies } = await signedIn({ expired: true })
		state.reply = reply
		const before = Date.now()
		await assert.rejects(readUser(request(), 300))
		assert.ok(Date.now() - before < 1000)
		assert.equal(sessionCookies().length, 1)
		// supabase-js keeps retrying for 25 s: answer, so the test process can end.
		state.reply = 'ok'
	}
})

test('a session Supabase no longer knows is signed out', async () => {
	const { state, request } = await signedIn({ expired: true })
	state.reply = 'gone'
	assert.equal(await readUser(request()), null)
})

test('the hint cookie says only that there is a session, and forgetSession clears everything', async () => {
	const { jar, store } = await signedIn()
	setSessionHint(store, true, false)
	assert.equal(jar.get(SESSION_COOKIE)?.value, '1')
	assert.ok(!jar.get(SESSION_COOKIE)?.options.httpOnly)
	store.set('NEXT_LOCALE', 'es')
	forgetSession(store, false)
	assert.deepEqual([...jar.keys()], ['NEXT_LOCALE'])
})
