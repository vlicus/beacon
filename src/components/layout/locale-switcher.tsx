'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations, type Locale } from 'next-intl'
import { Select } from '@components/ui/select'
import { getPathname, usePathname } from '@i18n/navigation'
import { LOCALE_COOKIE_MAX_AGE, LOCALE_NAMES, routing } from '@i18n/routing'
import { toQueryString } from '@lib/schemas/jobs-query'

/** Switching language keeps the page's query, such as the job filters a link from an AI brings. */
export function LocaleSwitcher() {
	// The prerendered header can't know the query: it ships the select without it and the browser adds it.
	return (
		<Suspense fallback={<LocaleSelect query='' />}>
			<LocaleSelectWithQuery />
		</Suspense>
	)
}

function LocaleSelectWithQuery() {
	return <LocaleSelect query={toQueryString(useSearchParams())} />
}

// The same cookie the proxy writes (next-intl's name and SameSite), so either can overwrite the other.
function storeLocale(locale: string) {
	document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
}

type Props = { query: string }

function LocaleSelect(context: Props) {
	const { query } = context
	const t = useTranslations('Header')
	const current = useLocale()
	const router = useRouter()
	const pathname = usePathname()
	const href = { pathname, query }

	// The new cookie makes the proxy rewrite to the other language's prerendered page, and refresh swaps it in without a
	// page load. The URL changes to that language's first, so there is no redirect and the query's commas stay as they
	// are. Not with router.replace: with refresh after it, going back several pages left the wrong one on screen.
	function switchTo(locale: Locale | null) {
		if (!locale || locale === current) return
		storeLocale(locale)
		window.history.replaceState(null, '', getPathname({ href, locale }))
		router.refresh()
	}

	// The theme button's grey ring and height, so the header's three controls read as a set. text-sm! beats the 16 px that
	// globals.css gives selects on touch screens, and `after:` makes the 26 px target 42 px tall.
	return (
		<Select value={current} onValueChange={switchTo}>
			<Select.Trigger
				size='sm'
				aria-label={`${t('language')}: ${LOCALE_NAMES[current]}`}
				className='gradient-edge theme-ring relative cursor-pointer gap-0.5 pr-1.5 pl-2.5 text-sm! font-medium uppercase after:absolute after:-inset-y-2 after:inset-x-0 data-[size=sm]:h-6.5 data-[size=sm]:rounded-full'>
				<Select.Value>{current}</Select.Value>
			</Select.Trigger>
			<Select.Content align='end' alignItemWithTrigger={false}>
				<Select.Group>
					{routing.locales.map(locale => (
						<Select.Item key={locale} value={locale} lang={locale}>
							{LOCALE_NAMES[locale]}
						</Select.Item>
					))}
				</Select.Group>
			</Select.Content>
		</Select>
	)
}
