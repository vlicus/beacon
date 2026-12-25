'use client'

import { useSyncExternalStore } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { useTracking } from '@hooks/use-tracking'
import { Link } from '@i18n/navigation'
import { createStore } from '@lib/browser-store'
import getQueryClient from '@lib/query-client'
import { jobsWithStatus } from '@lib/tracking'
import cn from '@utils/cn'

import type { AriaAttributes, ComponentProps, ReactNode } from 'react'
import type { TrackingStatus } from '@lib/schemas/tracking'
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

type Props = {
	current: 'JOBS' | TrackingStatus
	/** The query string the jobs tab goes back to. */
	search: string
	/** So a job that moves from one tab to another is seen to arrive. */
	counts: Record<TrackingStatus, number>
}

/** The jobs, and the reader's own by status: four pages, so links and not a tablist. */
export function BoardTabs(context: Props) {
	const { current, search, counts } = context
	const t = useTranslations('Tracking')

	return (
		<nav data-tour='TABS' aria-label={t('tabsLabel')} className='flex flex-wrap gap-x-2 border-b min-[375px]:gap-x-3 sm:gap-x-6'>
			<Tab href={{ pathname: '/', query: search }} current={current === 'JOBS'}>
				{t('tabJobs')}
			</Tab>
			<Tab href='/tracking' tour='STATUS' current={current === 'OPENED'} count={counts.OPENED}>
				{t('tabTracking')}
			</Tab>
			<Tab href='/applied' current={current === 'APPLIED'} count={counts.APPLIED}>
				{t('groups.APPLIED')}
			</Tab>
			<Tab href='/archived' current={current === 'ARCHIVED'} count={counts.ARCHIVED}>
				{t('groups.ARCHIVED')}
			</Tab>
		</nav>
	)
}

function Tab(context: { href: ComponentProps<typeof Link>['href']; current: boolean; count?: number; tour?: TourStep; children: ReactNode }) {
	const { href, current, count, tour, children } = context
	let ariaCurrent: AriaAttributes['aria-current']
	if (current) ariaCurrent = 'page'
	return (
		<Link
			href={href}
			data-tour={tour}
			aria-current={ariaCurrent}
			className={cn(
				'-mb-px inline-flex h-10 items-center rounded-t-sm border-b-2 border-transparent text-[0.8125rem] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 min-[390px]:text-sm',
				{ 'border-primary text-foreground': current }
			)}>
			{children}
			<Render.If value={count !== undefined}>
				<TabCount count={count ?? 0} />
			</Render.If>
		</Link>
	)
}

/** Only the browser knows the number: its room is kept, so the tabs do not move. Under 360 px there is none, and only each page's title has it. */
function TabCount(context: { count: number }) {
	const { count } = context
	let text = String(count)
	if (count > 99) text = '99+'
	return (
		<>
			{/* For the link's name: a flex container does not paint it. */}{' '}
			<span className={cn('ml-1 text-xs text-primary tabular-nums max-[359px]:hidden sm:ml-1.5', { invisible: count === 0 })}>{text}</span>
		</>
	)
}

/** The tabs, first thing in the four pages, so they stay under the pointer when it switches. */
export function TrackingTabs(context: Pick<Props, 'current'>) {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<TabsWithCounts {...context} />
		</QueryClientProvider>
	)
}

function TabsWithCounts(context: Pick<Props, 'current'>) {
	const { current } = context
	const { jobs } = useTracking()
	const counts = {
		OPENED: jobsWithStatus(jobs, 'OPENED').length,
		APPLIED: jobsWithStatus(jobs, 'APPLIED').length,
		ARCHIVED: jobsWithStatus(jobs, 'ARCHIVED').length
	}
	const search = useSyncExternalStore(lastSearch.subscribe, lastSearch.get, () => lastSearch.server)
	return (
		<div className='mb-6'>
			<BoardTabs current={current} search={search} counts={counts} />
		</div>
	)
}
