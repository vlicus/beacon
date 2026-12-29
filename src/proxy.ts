import { NextRequest, NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { COUNTRY_COOKIE, homeCountry } from '@lib/countries'
import { routing } from '@i18n/routing'

const intl = createMiddleware(routing)

export default function proxy(request: NextRequest) {
	const toCountry = countryRedirect(request)
	if (toCountry) return toCountry

	// Spanish unless the reader picked another language with the switcher (its cookie): most readers speak Spanish, whatever
	// their browser asks for. Not localeDetection: false, which would ignore the cookie too. Set, not deleted: next-intl
	// stores a language that differs from this header, and one nobody picked must not leave a cookie.
	const headers = new Headers(request.headers)
	headers.set('accept-language', routing.defaultLocale)
	const response = intl(new NextRequest(request.url, { headers }))
	// Its redirect from /es?… to /?… re-encodes the query: put the commas back, as toQueryString does (every "%2C" was a comma).
	const location = response.headers.get('location')
	if (location) response.headers.set('location', location.replaceAll('%2C', ','))
	return response
}

/**
 * Sends the home page, when its URL names no country, to the reader's Latin American country: the one they picked
 * (cookie), else their IP's (Vercel's header). A redirect, not a rewrite: the job board reads its filters from the
 * URL in the browser, so the URL has to name the country. Spain, search engines included, stays on the bare URL.
 */
function countryRedirect(request: NextRequest) {
	const url = request.nextUrl
	if (url.pathname !== '/' || url.searchParams.has('country')) return undefined

	const country = homeCountry(request.cookies.get(COUNTRY_COOKIE)?.value, request.headers.get('x-vercel-ip-country'))
	if (!country) return undefined

	const target = url.clone()
	target.searchParams.set('country', country)
	return NextResponse.redirect(target.toString().replaceAll('%2C', ','))
}

export const config = {
	// Skip API routes, Next/Vercel internals and anything with a file extension (icon.svg, logos).
	matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
}
