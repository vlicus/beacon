import { defineRouting } from 'next-intl/routing'

// A year, so the choice is remembered like localStorage would; next-intl's default is a session cookie.
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export const routing = defineRouting({
	locales: ['en', 'es'],
	// Everyone without the cookie gets it, search engines included: most readers speak Spanish (Spain and Latin America).
	defaultLocale: 'es',
	// URLs carry no locale: the proxy reads it from the cookie (it ignores Accept-Language) and rewrites to the prerendered /en or /es page.
	localePrefix: 'never',
	// Each page's folder, and its URL in each language. A URL in the other language redirects to the reader's own.
	pathnames: {
		'/': '/',
		'/ai': '/ai',
		'/tracking': { en: '/tracking', es: '/seguimiento' },
		'/applied': { en: '/applied', es: '/aplicadas' },
		'/archived': { en: '/archived', es: '/archivadas' },
		'/sources': { en: '/sources', es: '/fuentes' },
		'/privacy': { en: '/privacy', es: '/privacidad' }
	},
	localeCookie: { maxAge: LOCALE_COOKIE_MAX_AGE }
})

/** Each language named in itself, for the language switcher. */
export const LOCALE_NAMES: Record<(typeof routing.locales)[number], string> = {
	en: 'English',
	es: 'Español'
}
