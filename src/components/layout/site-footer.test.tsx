import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { FooterLinks } from '@components/layout/site-footer'
import { CONTACT } from '@lib/contact'

const BEACON_EMAIL = 'samu.cobas.beacon@gmail.com'

const html = renderToStaticMarkup(
	<NextIntlClientProvider locale='es' messages={es} timeZone='UTC'>
		<FooterLinks />
	</NextIntlClientProvider>
)
const anchors = html.match(/<a\b[^>]*>/g) ?? []
const anchorTo = (href: string) => anchors.find(anchor => anchor.includes(`href="${href}"`)) ?? ''

test('footer: links to the Beacon email, LinkedIn and the repo', () => {
	assert.equal(anchors.length, 3)
	assert.ok(anchorTo(`mailto:${BEACON_EMAIL}`))
	assert.ok(anchorTo(CONTACT.linkedin))
	assert.ok(anchorTo(CONTACT.github))
})

test('footer: the Beacon address is the only email on it', () => {
	assert.equal(html.match(/mailto:/g)?.length, 1)
	const emails = html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []
	assert.ok(emails.length > 0)
	for (const email of emails) assert.equal(email, BEACON_EMAIL)
})

test('footer: every link has an accessible name', () => {
	for (const anchor of anchors) assert.match(anchor, /aria-label="[^"]+"/)
})

test('footer: external links open in a new tab and say so', () => {
	for (const href of [CONTACT.linkedin, CONTACT.github]) {
		assert.match(anchorTo(href), /target="_blank"/)
		assert.match(anchorTo(href), /rel="noopener"/)
		// aria-label replaces the link's content, so an sr-only note inside it would not be read.
		const label = anchorTo(href).match(/aria-label="([^"]+)"/)?.[1] ?? ''
		assert.ok(label.endsWith(` ${es.Jobs.newTab}`), label)
	}
})
