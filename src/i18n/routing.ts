import { defineRouting } from 'next-intl/routing'

// A year, so the choice is remembered like localStorage would; next-intl's default is a session cookie.
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export const routing = defineRouting({
	// The switcher lists them in this order.
	locales: ['es', 'en', 'ca'],
	// Everyone without the cookie gets it, search engines included: most readers speak Spanish (Spain and Latin America).
	defaultLocale: 'es',
	// URLs carry no locale: the proxy reads it from the cookie (it ignores Accept-Language) and rewrites to that language's prerendered page (/es, /en or /ca).
	localePrefix: 'never',
	// Each page's folder, and its URL in each language. A URL in another language redirects to the reader's own.
	pathnames: {
		'/': '/',
		'/ai': '/ai',
		'/tracking': { en: '/tracking', es: '/seguimiento', ca: '/seguiment' },
		'/applied': { en: '/applied', es: '/aplicadas', ca: '/aplicades' },
		'/archived': { en: '/archived', es: '/archivadas', ca: '/arxivades' },
		'/sources': { en: '/sources', es: '/fuentes', ca: '/fonts' },
		'/privacy': { en: '/privacy', es: '/privacidad', ca: '/privacitat' },
		'/panel': '/panel'
	},
	localeCookie: { maxAge: LOCALE_COOKIE_MAX_AGE }
})

/** Each language named in itself, for the language switcher. */
export const LOCALE_NAMES: Record<(typeof routing.locales)[number], string> = {
	es: 'Español',
	en: 'English',
	ca: 'Català'
}
