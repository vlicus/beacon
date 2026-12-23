'use client'

import { useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@i18n/navigation'
import { createStore } from '@lib/browser-store'
import cn from '@utils/cn'

import type { AriaAttributes, ReactNode } from 'react'
import type { TourStep } from '@lib/tour'

function parseSearch(raw: string | null) {
	try {
		const search: unknown = JSON.parse(raw ?? '""')
		if (typeof search === 'string') return search
	} catch {}
	return ''
}

/** The last search's query string, so the way back from the tracking keeps its filters. It lasts as long as the tab. */
export const lastSearch = createStore('beacon:search', parseSearch, () => sessionStorage)

type Props = { current: 'JOBS' | 'TRACKING' | 'ARCHIVED'; jobsHref: string }

/** The jobs, the tracking and the archived ones: three pages, so links and not a tablist. */
export function BoardTabs(context: Props) {
	const { current, jobsHref } = context
	const t = useTranslations('Tracking')

	return (
		<nav data-tour='TABS' aria-label={t('tabsLabel')} className='flex gap-4 border-b sm:gap-6'>
			<Tab href={jobsHref} current={current === 'JOBS'}>
				{t('tabJobs')}
			</Tab>
			<Tab href='/seguimiento' tour='STATUS' current={current === 'TRACKING'}>
				{t('tabTracking')}
			</Tab>
			<Tab href='/archivadas' current={current === 'ARCHIVED'}>
				{t('groups.ARCHIVED')}
			</Tab>
		</nav>
	)
}

function Tab(context: { href: string; current: boolean; tour?: TourStep; children: ReactNode }) {
	const { href, current, tour, children } = context
	let ariaCurrent: AriaAttributes['aria-current']
	if (current) ariaCurrent = 'page'
	return (
		<Link
			href={href}
			data-tour={tour}
			aria-current={ariaCurrent}
			className={cn(
				'-mb-px inline-flex h-10 items-center rounded-t-sm border-b-2 border-transparent text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
				{ 'border-primary text-foreground': current }
			)}>
			{children}
		</Link>
	)
}

/** The tabs, first thing in the three pages, so they stay under the pointer when it switches. */
export function TrackingTabs(context: Pick<Props, 'current'>) {
	const { current } = context
	const search = useSyncExternalStore(lastSearch.subscribe, lastSearch.get, () => lastSearch.server)
	let jobsHref = '/'
	if (search) jobsHref = `/?${search}`
	return (
		<div className='mb-6'>
			<BoardTabs current={current} jobsHref={jobsHref} />
		</div>
	)
}
