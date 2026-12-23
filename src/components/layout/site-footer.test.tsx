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

test('footer: links to the Beacon email, LinkedIn, the repo and Beacon\'s own pages', () => {
	assert.equal(anchors.length, 7)
	assert.ok(anchorTo(`mailto:${BEACON_EMAIL}`))
	assert.ok(anchorTo(CONTACT.linkedin))
	assert.ok(anchorTo(CONTACT.github))
	for (const page of ['/seguimiento', '/fuentes', '/privacidad', '/?tour=1']) assert.ok(anchorTo(page), page)
})

test('footer: the sources page opens in the same tab', () => {
	assert.doesNotMatch(anchorTo('/fuentes'), /target=/)
})

test('footer: the Beacon address is the only email on it', () => {
	assert.equal(html.match(/mailto:/g)?.length, 1)
	const emails = html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []
	assert.ok(emails.length > 0)
	for (const email of emails) assert.equal(email, BEACON_EMAIL)
})

test('footer: every link has an accessible name', () => {
	// A link with visible text needs no aria-label; one that may show only an icon does.
	const links = html.match(/<a\b[^>]*>.*?<\/a>/g) ?? []
	assert.equal(links.length, anchors.length)
	for (const link of links) {
		const text = link.replace(/<[^>]+>/g, '').trim()
		assert.ok(/aria-label="[^"]+"/.test(link) || text.length > 0, link)
	}
})

test('footer: a named button copies the email, and a status region says whether it worked', () => {
	// A mailto link does nothing where no mail app is set up, as with webmail on Windows.
	assert.match(html, new RegExp(`<button type="button" aria-label="${es.Footer.copyEmail}"`))
	assert.match(html, /role="status"/)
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
