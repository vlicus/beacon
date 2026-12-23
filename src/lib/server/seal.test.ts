import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { parseSessionKey, seal, unseal } from '@lib/server/seal'

const key = randomBytes(32)

test('seal: only the same key and name open it', () => {
	const sealed = seal('session', 'Ana Pérez 🚀', key)
	assert.equal(unseal('session', sealed, key), 'Ana Pérez 🚀')
	assert.equal(unseal('session', sealed, randomBytes(32)), null)
	assert.equal(unseal('other', sealed, key), null)
})

test('seal: the same text never seals the same twice', () => {
	assert.notEqual(seal('session', 'x', key), seal('session', 'x', key))
})

test('unseal: a changed, cut or empty value opens as nothing', () => {
	const bytes = Buffer.from(seal('session', 'some text', key), 'base64url')
	for (const index of [0, 14, bytes.length - 1]) {
		const changed = Buffer.from(bytes)
		changed[index] ^= 1
		assert.equal(unseal('session', changed.toString('base64url'), key), null, `byte ${index}`)
	}
	assert.equal(unseal('session', bytes.subarray(0, -1).toString('base64url'), key), null)
	for (const value of ['', 'x', '%%%']) assert.equal(unseal('session', value, key), null)
})

test('parseSessionKey: takes 32 bytes in base64 and never shows a wrong value', () => {
	assert.equal(parseSessionKey(key.toString('base64')).compare(key), 0)
	const short = randomBytes(16).toString('base64')
	for (const secret of [undefined, '', short, 'not base64 but quite a long sentence!!!!!!!!']) {
		assert.throws(
			() => parseSessionKey(secret),
			(error: Error) => error.message.includes('SESSION_SECRET') && (!secret || !error.message.includes(secret))
		)
	}
})
