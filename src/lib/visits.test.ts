import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countedUrl } from '@lib/visits'

const SITE = 'https://x.test'

test('the panel and the owner’s browsers are never counted', () => {
	assert.equal(countedUrl(`${SITE}/panel`, false), null)
	assert.equal(countedUrl(`${SITE}/panel?error=1`, false), null)
	assert.equal(countedUrl(`${SITE}/?ref=linkedin`, true), null)
	assert.equal(countedUrl(`${SITE}/ai`, true), null)
})

test('a link with ?ref= counts as its own page, on any page and with other params', () => {
	assert.equal(countedUrl(`${SITE}/?ref=LinkedIn&country=MX`, false), `${SITE}/ref/linkedin`)
	assert.equal(countedUrl(`${SITE}/ai?ref=whatsapp`, false), `${SITE}/ref/whatsapp`)
})

test('any other visit is sent as it is, an odd ?ref= included', () => {
	for (const path of ['/', '/?tech=react,typescript', '/?ref=', '/?ref=a%20b', '/?ref=%3Cb%3E', '/?ref=a/b', `/?ref=${'a'.repeat(31)}`]) {
		assert.equal(countedUrl(SITE + path, false), SITE + path)
	}
})
