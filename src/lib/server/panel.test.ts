import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPassword, closePanel, isPanelOpen, openPanel, panelEnv } from '@lib/server/panel'

const PASSWORD = 'a-long-random-password-for-tests'
const DAY_MS = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-12-27T12:00:00Z')

/** A browser's cookies, with the options each one was set with. */
function fakeStore() {
	const cookies = new Map<string, string>()
	const options: Record<string, unknown>[] = []
	return {
		cookies,
		options,
		getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
		set(name: string, value: string, given: object = {}) {
			options.push({ name, ...given })
			cookies.set(name, value)
		}
	}
}

test('panelEnv: there is no panel without a token and a password of 20 characters', () => {
	assert.deepEqual(panelEnv({ PANEL_PASSWORD: PASSWORD, ANALYTICS_TOKEN: 'token' }), { password: PASSWORD, token: 'token' })
	assert.equal(panelEnv({ ANALYTICS_TOKEN: 'token' }), null)
	assert.equal(panelEnv({ PANEL_PASSWORD: PASSWORD }), null)
	assert.equal(panelEnv({ PANEL_PASSWORD: 'x'.repeat(19), ANALYTICS_TOKEN: 'token' }), null)
	assert.equal(panelEnv({ PANEL_PASSWORD: '', ANALYTICS_TOKEN: '' }), null)
	// fetch's error for a header it can't send has the whole header in it, and the page logs errors.
	assert.equal(panelEnv({ PANEL_PASSWORD: PASSWORD, ANALYTICS_TOKEN: ' token\n' })?.token, 'token')
	assert.equal(panelEnv({ PANEL_PASSWORD: PASSWORD, ANALYTICS_TOKEN: 'to\nken' }), null)
})

test('checkPassword: takes only the exact password', () => {
	assert.equal(checkPassword(PASSWORD, PASSWORD), true)
	for (const given of ['', null, undefined, PASSWORD.slice(0, -1), `${PASSWORD} `, 'x'.repeat(1_000_000), new File([], 'x')]) {
		assert.equal(checkPassword(given, PASSWORD), false)
	}
})

test('the session opens with the password and lasts 30 days', () => {
	const store = fakeStore()
	assert.equal(isPanelOpen(store, PASSWORD, true, NOW), false)
	openPanel(store, PASSWORD, true, NOW)
	assert.equal(isPanelOpen(store, PASSWORD, true, NOW), true)
	assert.equal(isPanelOpen(store, PASSWORD, true, NOW + 30 * DAY_MS - 1), true)
	assert.equal(isPanelOpen(store, PASSWORD, true, NOW + 30 * DAY_MS), false)
	assert.deepEqual(store.options, [{ name: '__Host-beacon-panel', httpOnly: true, sameSite: 'strict', secure: true, path: '/', maxAge: 30 * 24 * 60 * 60 }])
})

test('a changed cookie, a new password and signing out close the session', () => {
	const store = fakeStore()
	openPanel(store, PASSWORD, false, NOW)
	assert.equal(isPanelOpen(store, `${PASSWORD}-new`, false, NOW), false)

	const [[name, sealed]] = store.cookies
	for (const value of ['', 'x', '9999999999999', `${sealed.slice(0, -2)}AA`]) {
		store.cookies.set(name, value)
		assert.equal(isPanelOpen(store, PASSWORD, false, NOW), false, value)
	}

	openPanel(store, PASSWORD, false, NOW)
	closePanel(store, false)
	assert.equal(isPanelOpen(store, PASSWORD, false, NOW), false)
	assert.equal(store.options.at(-1)?.maxAge, 0)
})
