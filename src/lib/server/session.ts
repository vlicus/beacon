import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { seal, unseal } from '@lib/server/seal'
import { SESSION_COOKIE } from '@lib/tracking'

// The reader's Supabase session, in cookies only this server can read. Supabase's own cookie would hold the email and
// the name in plain base64. Without 'server-only', so the tests can import it.

const DAY_MS = 24 * 60 * 60 * 1000
/** Supabase sessions never end on their own: a copied cookie would work for ever. */
const MAX_IDLE_MS = 14 * DAY_MS
const MAX_AGE_MS = 30 * DAY_MS
/** The time to come back from Google. */
const LOGIN_SECONDS = 10 * 60
/** supabase-js retries a failed renewal for about 25 s. */
const TIMEOUT_MS = 8000

const STORAGE_KEY = 'beacon-auth'
/** A browser drops a cookie over 4096 bytes, name and attributes included. */
const CHUNK = 3500

/** For every answer about one reader: the CDN must never keep it. */
export const PRIVATE = { 'Cache-Control': 'private, no-store' }

/** For the logs: never the whole error, which can carry a reader's data. */
export function errorText(error: unknown) {
	const { name, code, message } = Object(error) as { name?: string; code?: string; message?: string }
	return [name, code, message].filter(Boolean).join(' ')
}

/** Next's cookies(), or a fake one. */
export type CookieStore = { getAll(): { name: string; value: string }[]; set(name: string, value: string, options?: object): unknown }

export type User = { id: string; email: string }

type SessionEnv = {
	url: string
	key: string
	sessionKey: Buffer
	/** False only on localhost, which has no HTTPS. */
	secure: boolean
	userAgent: string | null
	now?: () => number
}

/** What the session cookie holds besides Supabase's session: enough to end it on time and in another browser. */
const EnvelopeSchema = z.object({ session: z.string(), id: z.string(), started: z.number(), seen: z.number(), browser: z.string() })

const BROWSERS = [/Edg/, /OPR|Opera/, /SamsungBrowser/, /Firefox|FxiOS/, /Chrome|CriOS/, /Safari/]
const SYSTEMS = [/iPhone|iPad|iPod/, /Android/, /Windows/, /Mac OS X/, /CrOS/, /Linux/]

/** The browser and the system, without versions, which change with every update. */
function browserOf(userAgent: string | null) {
	const indexIn = (patterns: RegExp[]) => patterns.findIndex(pattern => pattern.test(userAgent ?? ''))
	return `${indexIn(BROWSERS)}-${indexIn(SYSTEMS)}`
}

/** Supabase's id of the session, the same after each renewal and new with each login. */
function sessionIdOf(session: string): string {
	try {
		const { access_token } = JSON.parse(session)
		return String(JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url').toString()).session_id)
	} catch {
		return ''
	}
}

const cookieOptions = (secure: boolean) => ({ httpOnly: true, sameSite: 'lax', secure, path: '/' })

/** __Host-: the browser takes it only over HTTPS and from this exact host. */
function cookiePrefix(secure: boolean) {
	if (secure) return `__Host-${STORAGE_KEY}`
	return STORAGE_KEY
}

/** supabase-js's storage. Each value is encrypted whole and then split, so no piece can be read or swapped on its own. */
function cookieStorage(env: SessionEnv, store: CookieStore) {
	const { sessionKey, secure, userAgent, now = Date.now } = env
	const cookies = new Map(store.getAll().map(({ name, value }) => [name, value]))
	const nameOf = (key: string) => cookiePrefix(secure) + key.slice(STORAGE_KEY.length)

	function read(key: string) {
		let sealed = ''
		for (let index = 0; cookies.has(`${nameOf(key)}.${index}`); index++) sealed += cookies.get(`${nameOf(key)}.${index}`)
		return unseal(key, sealed, sessionKey)
	}

	function remove(key: string) {
		for (let index = 0; cookies.has(`${nameOf(key)}.${index}`); index++) {
			cookies.delete(`${nameOf(key)}.${index}`)
			store.set(`${nameOf(key)}.${index}`, '', { ...cookieOptions(secure), maxAge: 0 })
		}
	}

	function write(key: string, value: string, maxAge: number) {
		remove(key)
		const sealed = seal(key, value, sessionKey)
		for (let index = 0; index * CHUNK < sealed.length; index++) {
			const piece = sealed.slice(index * CHUNK, (index + 1) * CHUNK)
			cookies.set(`${nameOf(key)}.${index}`, piece)
			store.set(`${nameOf(key)}.${index}`, piece, { ...cookieOptions(secure), maxAge })
		}
	}

	/** The session, unless it is too old, went unused for too long or comes from another browser. */
	function readSession() {
		const text = read(STORAGE_KEY)
		if (!text) return undefined
		const envelope = EnvelopeSchema.parse(JSON.parse(text))
		if (now() - envelope.started > MAX_AGE_MS || now() - envelope.seen > MAX_IDLE_MS) return undefined
		if (envelope.browser !== browserOf(userAgent)) return undefined
		return envelope
	}

	return {
		getItem(key: string) {
			if (key !== STORAGE_KEY) return read(key)
			const envelope = readSession()
			if (envelope) return envelope.session
			remove(key)
			return null
		},
		setItem(key: string, value: string) {
			if (key !== STORAGE_KEY) return write(key, value, LOGIN_SECONDS)
			const id = sessionIdOf(value)
			const seen = now()
			let started = seen
			// A renewal, not a new login: the 30 days keep counting.
			const current = readSession()
			if (current && current.id === id) started = current.started
			const envelope = { session: value, id, started, seen, browser: browserOf(userAgent) }
			write(key, JSON.stringify(envelope), Math.ceil((started + MAX_AGE_MS - seen) / 1000))
		},
		removeItem: remove
	}
}

/** One per request: it holds the reader's session. */
export function createSessionDb(env: SessionEnv, store: CookieStore, fetch: typeof globalThis.fetch = globalThis.fetch): SupabaseClient {
	// A renewal that ended after the answer was sent could not save its new token, and the next one would sign the reader out.
	const deadline = AbortSignal.timeout(TIMEOUT_MS)
	return createClient(env.url, env.key, {
		auth: {
			flowType: 'pkce',
			persistSession: true,
			autoRefreshToken: false,
			detectSessionInUrl: false,
			storageKey: STORAGE_KEY,
			storage: cookieStorage(env, store)
		},
		global: {
			fetch: (input, init) => {
				const signals = [deadline]
				if (init?.signal) signals.push(init.signal)
				return fetch(input, { ...init, signal: AbortSignal.any(signals) })
			}
		}
	})
}

/** Who is signed in; null when nobody is. Throws when Supabase can't tell, which must not sign anyone out. */
export async function readUser(db: SupabaseClient, timeoutMs = TIMEOUT_MS): Promise<User | null> {
	let timer: ReturnType<typeof setTimeout> | undefined
	const timeout = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error('Supabase Auth did not answer in time')), timeoutMs)
	})
	try {
		// Not getSession(): it does not check the token.
		const { data, error } = await Promise.race([db.auth.getClaims(), timeout])
		if (isAuthRetryableFetchError(error)) throw new Error('Supabase Auth is not available')
		if (error || !data) return null
		return { id: data.claims.sub, email: data.claims.email ?? '' }
	} finally {
		clearTimeout(timer)
	}
}

/** Tells the browser whether to ask for the tracking, so a visit without an account costs no request. */
export function setSessionHint(store: CookieStore, signedIn: boolean, secure: boolean) {
	if (signedIn) store.set(SESSION_COOKIE, '1', { sameSite: 'lax', secure, path: '/', maxAge: MAX_AGE_MS / 1000 })
	else store.set(SESSION_COOKIE, '', { sameSite: 'lax', secure, path: '/', maxAge: 0 })
}

/** Signs this browser out whatever Supabase answers. */
export function forgetSession(store: CookieStore, secure: boolean) {
	for (const { name } of store.getAll()) {
		if (name.startsWith(cookiePrefix(secure))) store.set(name, '', { ...cookieOptions(secure), maxAge: 0 })
	}
	setSessionHint(store, false, secure)
}
