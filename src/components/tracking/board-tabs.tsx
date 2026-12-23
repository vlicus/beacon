'use client'

import { useSyncExternalStore } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { useTracking } from '@hooks/use-tracking'
import { Link } from '@i18n/navigation'
import { createStore } from '@lib/browser-store'
import getQueryClient from '@lib/query-client'
import { activeCount } from '@lib/tracking'
import cn from '@utils/cn'

import type { AriaAttributes, ReactNode } from 'react'

function parseSearch(raw: string | null) {
	try {
		const search: unknown = JSON.parse(raw ?? '""')
		if (typeof search === 'string') return search
	} catch {}
	return ''
}

/** The last search's query string, so the way back from the tracking keeps its filters. It lasts as long as the tab. */
export const lastSearch = createStore('beacon:search', parseSearch, () => sessionStorage)

type Props = { current: 'JOBS' | 'TRACKING'; hasAny: boolean; count?: number; jobsHref: string }

/** The jobs and the tracking: two pages, so links and not a tablist. Nothing while no job is tracked. */
export function BoardTabs(context: Props) {
	const { current, hasAny, count, jobsHref } = context
	const t = useTranslations('Tracking')

	return (
		<Render.If value={hasAny}>
			<nav aria-label={t('tabsLabel')} className='flex gap-6 border-b'>
				<Tab href={jobsHref} current={current === 'JOBS'}>
					{t('tabJobs')}
				</Tab>
				<Tab href='/seguimiento' current={current === 'TRACKING'}>
					{t('tabTracking')}
					<Render.If value={count}>
						<span className='rounded-full bg-muted px-1.5 text-xs tabular-nums'>{count}</span>
					</Render.If>
				</Tab>
			</nav>
		</Render.If>
	)
}

function Tab(context: { href: string; current: boolean; children: ReactNode }) {
	const { href, current, children } = context
	let ariaCurrent: AriaAttributes['aria-current']
	if (current) ariaCurrent = 'page'
	return (
		<Link
			href={href}
			aria-current={ariaCurrent}
			className={cn(
				'-mb-px inline-flex h-10 items-center gap-1.5 rounded-t-sm border-b-2 border-transparent text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
				{ 'border-primary text-foreground': current }
			)}>
			{children}
		</Link>
	)
}

/**
 * The tabs with the reader's own tracking. First thing in both pages, so they stay under the pointer when it switches.
 * Their room is always taken: appearing after a first opened job, they push nothing down.
 */
export function TrackingTabs(context: Pick<Props, 'current'>) {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<div className='mb-6 h-10'>
				<ReaderTabs {...context} />
			</div>
		</QueryClientProvider>
	)
}

function ReaderTabs(context: Pick<Props, 'current'>) {
	const { current } = context
	const { hasAny, jobs } = useTracking()
	const search = useSyncExternalStore(lastSearch.subscribe, lastSearch.get, () => lastSearch.server)
	let jobsHref = '/'
	if (search) jobsHref = `/?${search}`
	return <BoardTabs current={current} hasAny={hasAny} count={activeCount(jobs)} jobsHref={jobsHref} />
}
