import { createHash, timingSafeEqual } from 'node:crypto'
import { seal, unseal } from '@lib/server/seal'
import type { CookieStore } from '@lib/server/session'

// The owner's private page, /panel: one password and no account. Without 'server-only', so the tests can import it.

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
/** Nothing slows a guesser down but the limit on /api, so a short password is as good as none. */
const MIN_PASSWORD = 20

const sha256 = (text: string) => createHash('sha256').update(text).digest()

/** The cookie's key comes from the password, so a new password closes every session. */
const keyOf = (password: string) => sha256(`beacon-panel:${password}`)

/** __Host-: the browser takes it only over HTTPS and from this exact host. */
function cookieName(secure: boolean) {
	if (secure) return '__Host-beacon-panel'
	return 'beacon-panel'
}

const cookieOptions = (secure: boolean, maxAge: number) => ({ httpOnly: true, sameSite: 'strict', secure, path: '/', maxAge })

type Env = Record<string, string | undefined>

/** Null when either variable is missing or wrong: then there is no panel, as in a copy of the repository. */
export function panelEnv(env: Env = process.env) {
	const { PANEL_PASSWORD: password = '', ANALYTICS_TOKEN = '' } = env
	const token = ANALYTICS_TOKEN.trim()
	// A line break inside the token would make fetch fail with the token in its message, and so in the logs.
	if (password.length < MIN_PASSWORD || !/^\S+$/.test(token)) return null
	return { password, token }
}

/** `given` comes from a form. Comparing digests takes the same time however much of it is right. */
export function checkPassword(given: unknown, password: string) {
	return typeof given === 'string' && timingSafeEqual(sha256(given), sha256(password))
}

export function openPanel(store: CookieStore, password: string, secure: boolean, now = Date.now()) {
	const name = cookieName(secure)
	store.set(name, seal(name, String(now + MAX_AGE_MS), keyOf(password)), cookieOptions(secure, MAX_AGE_MS / 1000))
}

export function closePanel(store: CookieStore, secure: boolean) {
	store.set(cookieName(secure), '', cookieOptions(secure, 0))
}

export function isPanelOpen(store: Pick<CookieStore, 'getAll'>, password: string, secure: boolean, now = Date.now()) {
	const name = cookieName(secure)
	const sealed = store.getAll().find(cookie => cookie.name === name)?.value
	// unseal gives null for what openPanel did not write with this password, and Number(null) is 0: long expired.
	return now < Number(unseal(name, sealed ?? '', keyOf(password)))
}
