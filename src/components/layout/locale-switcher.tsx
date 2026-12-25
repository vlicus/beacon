'use client'

import { Suspense, type MouseEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations, type Locale } from 'next-intl'
import { getPathname, usePathname } from '@i18n/navigation'
import { LOCALE_COOKIE_MAX_AGE, LOCALE_NAMES, routing } from '@i18n/routing'
import { toQueryString } from '@lib/schemas/jobs-query'

/** Switching language keeps the page's query, such as the job filters a link from an AI brings. */
export function LocaleSwitcher() {
	// The prerendered header can't know the query: it ships the bare links and the browser adds the query.
	return (
		<Suspense fallback={<LocaleLinks query='' />}>
			<LocaleLinksWithQuery />
		</Suspense>
	)
}

function LocaleLinksWithQuery() {
	return <LocaleLinks query={toQueryString(useSearchParams())} />
}

// The same cookie the proxy writes (next-intl's name and SameSite), so either can overwrite the other.
function storeLocale(locale: string) {
	document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
}

type Props = { query: string }

function LocaleLinks(context: Props) {
	const { query } = context
	const t = useTranslations('Header')
	const current = useLocale()
	const router = useRouter()
	const pathname = usePathname()
	const href = { pathname, query }

	// The new cookie makes the proxy rewrite to the other language's prerendered page, and refresh swaps it in without a
	// page load. The URL changes to that language's first, so there is no redirect and the query's commas stay as they
	// are. Not with router.replace: with refresh after it, going back several pages left the wrong one on screen.
	function switchTo(event: MouseEvent, locale: Locale) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
		event.preventDefault()
		if (locale === current) return
		storeLocale(locale)
		window.history.replaceState(null, '', getPathname({ href, locale }))
		router.refresh()
	}

	return (
		<nav aria-label={t('language')} className='flex items-center gap-1 text-sm'>
			{/* The href is for a new tab or no JS: a full load of /es/…, where the proxy stores the cookie and
          redirects to the bare URL. */}
			{routing.locales.map(locale => (
				<a
					key={locale}
					href={getPathname({ href, locale, forcePrefix: true })}
					onClick={event => switchTo(event, locale)}
					lang={locale}
					hrefLang={locale}
					aria-label={LOCALE_NAMES[locale]}
					aria-current={locale === current}
					className='rounded-md px-1.5 py-1 font-medium uppercase sm:px-2 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-current:text-foreground aria-current:underline aria-current:underline-offset-4'>
					{locale}
				</a>
			))}
		</nav>
	)
}
