import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextRequest } from 'next/server'
import proxy from './proxy'

test('a prefixed URL stores the language for a year and redirects to the bare URL, commas kept', () => {
	// Next's server hands the proxy the query already re-encoded, as /es/ai?tech=react,typescript arrives.
	const response = proxy(new NextRequest('http://x.test/en/ai?tech=react%2Ctypescript'))
	assert.equal(response.status, 307)
	assert.equal(response.headers.get('location'), 'http://x.test/ai?tech=react,typescript')
	assert.match(response.headers.get('set-cookie') ?? '', /NEXT_LOCALE=en;.*Max-Age=31536000/i)
})

test('a reader who picked no language gets no cookie, and /es only stores Spanish over another language', () => {
	const cookieOf = (url: string, headers: Record<string, string> = {}) => proxy(new NextRequest(url, { headers })).headers.get('set-cookie')
	assert.equal(cookieOf('http://x.test/'), null)
	assert.equal(cookieOf('http://x.test/', { 'accept-language': 'en-US,en;q=0.9' }), null)
	assert.equal(cookieOf('http://x.test/privacy'), null)
	assert.equal(cookieOf('http://x.test/es/ai'), null)
	assert.match(cookieOf('http://x.test/es/ai', { cookie: 'NEXT_LOCALE=en' }) ?? '', /NEXT_LOCALE=es;/)
})

const MEXICO = { 'x-vercel-ip-country': 'MX' }
const locationOf = (url: string, headers: Record<string, string> = {}) => proxy(new NextRequest(url, { headers })).headers.get('location')

test('the home page sends a reader in Latin America to their country, commas kept', () => {
	const response = proxy(new NextRequest('http://x.test/?tech=react%2Ctypescript', { headers: MEXICO }))
	assert.equal(response.status, 307)
	assert.equal(response.headers.get('location'), 'http://x.test/?tech=react,typescript&country=MX')
})

test('the country in the URL beats the cookie, and the cookie beats the IP', () => {
	assert.equal(locationOf('http://x.test/?country=AR', MEXICO), null)
	assert.equal(locationOf('http://x.test/', { ...MEXICO, cookie: 'BEACON_COUNTRY=ES' }), null)
	assert.equal(locationOf('http://x.test/', { ...MEXICO, cookie: 'BEACON_COUNTRY=AR' }), 'http://x.test/?country=AR')
})

test('Spain, readers with no country and the other pages are never sent anywhere', () => {
	assert.equal(locationOf('http://x.test/', { 'x-vercel-ip-country': 'ES' }), null)
	assert.equal(locationOf('http://x.test/'), null)
	assert.equal(locationOf('http://x.test/ai', MEXICO), null)
	assert.equal(locationOf('http://x.test/fuentes', MEXICO), null)
})

test('a prefixed URL from Latin America takes two redirects and then stops', () => {
	const first = locationOf('http://x.test/es?tech=react', MEXICO)
	assert.equal(first, 'http://x.test/?tech=react')
	const second = locationOf(first ?? '', MEXICO)
	assert.equal(second, 'http://x.test/?tech=react&country=MX')
	assert.equal(locationOf(second ?? '', MEXICO), null)
})

const rewriteOf = (headers: Record<string, string>) => proxy(new NextRequest('http://x.test/ai', { headers })).headers.get('x-middleware-rewrite')

test('a reader with no language picked gets Spanish, whatever their browser asks for', () => {
	assert.equal(rewriteOf({ 'accept-language': 'en-US,en;q=0.9' }), 'http://x.test/es/ai')
	assert.equal(rewriteOf({}), 'http://x.test/es/ai')
})

test('a language picked with the switcher still wins', () => {
	assert.equal(rewriteOf({ cookie: 'NEXT_LOCALE=en' }), 'http://x.test/en/ai')
	assert.equal(rewriteOf({ cookie: 'NEXT_LOCALE=en', 'accept-language': 'es-ES' }), 'http://x.test/en/ai')
})

test('a page answers at its URL in the reader\'s language, and one in another language redirects there with its query', () => {
	const EN = { cookie: 'NEXT_LOCALE=en' }
	const spanish = proxy(new NextRequest('http://x.test/seguimiento'))
	assert.equal(spanish.headers.get('x-middleware-rewrite'), 'http://x.test/es/tracking')
	const english = proxy(new NextRequest('http://x.test/tracking', { headers: EN }))
	assert.equal(english.headers.get('x-middleware-rewrite'), 'http://x.test/en/tracking')
	assert.equal(locationOf('http://x.test/seguimiento?error=login', EN), 'http://x.test/tracking?error=login')
	assert.equal(locationOf('http://x.test/tracking'), 'http://x.test/seguimiento')
	assert.equal(locationOf('http://x.test/en/privacy'), 'http://x.test/privacy')
	const CA = { cookie: 'NEXT_LOCALE=ca' }
	const catalan = proxy(new NextRequest('http://x.test/seguiment', { headers: CA }))
	assert.equal(catalan.headers.get('x-middleware-rewrite'), 'http://x.test/ca/tracking')
	assert.equal(locationOf('http://x.test/seguimiento', CA), 'http://x.test/seguiment')
	assert.equal(locationOf('http://x.test/seguiment'), 'http://x.test/seguimiento')
})
