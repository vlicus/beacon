'use client'

import type { ReactNode } from 'react'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import Render from '@components/render'
import { Skeleton } from '@components/ui/skeleton'
import { Link } from '@i18n/navigation'
import getQueryClient from '@lib/query-client'
import { SOURCE_IDS, SOURCES } from '@lib/sources'
import Sources, { type RunSummary } from '@models/sources'
import cn from '@utils/cn'

type StatusProps = {
	/** One line per source, for the sources page, instead of every source together. */
	perSource?: boolean
}

/**
 * When the sources last updated: all together on the home page, or one line per source on the sources page. It
 * keeps a stalled ingestion in view (say, the token that starts the ingest expired). While it loads it shows placeholder
 * lines; if it fails, nothing: the list matters more.
 */
export function SourcesStatus(context: StatusProps) {
	const { perSource = false } = context
	const t = useTranslations('Sources')
	const { data, isPending } = useQuery(Sources.queryOptions())

	let summaries = Sources.summarize(data?.runs ?? [])
	let placeholders = 1
	if (perSource) {
		summaries = Sources.bySource(data?.runs ?? [])
		// One line per source, as once every source has run, so the sections below do not jump when the runs arrive.
		placeholders = SOURCE_IDS.length
	}

	return (
		// Holds at least one line, so the home page's list does not move when the runs arrive.
		<div className='min-h-5'>
			<Render.If value={isPending}>
				{/* Hidden from screen readers: on the home page, the job list already announces its own loading. */}
				<div aria-hidden className={cn({ 'flex flex-col gap-y-2': perSource })}>
					{Array.from({ length: placeholders }, (_, index) => (
						<Skeleton key={index} className='my-0.5 h-4 w-64 max-w-full motion-reduce:animate-none' />
					))}
				</div>
			</Render.If>
			{/* An empty <ul> with a name reads as "list, 0 items": it shows only once there are runs. */}
			<Render.If value={data?.runs.length}>
				<ul aria-label={t('label')} className={cn('flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground', { 'flex-col gap-y-2': perSource })}>
					{summaries.map(summary => (
						<SourceRun key={summary.key} summary={summary} />
					))}
				</ul>
			</Render.If>
		</div>
	)
}

/** The status of every source, one per line, for the sources page. It brings its own query client: that page has no JobBoard. */
export function SourcesDetail() {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<SourcesStatus perSource />
		</QueryClientProvider>
	)
}

const LINK = 'rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

type Props = { summary: RunSummary }

/** One line of the status. A source links to its home page; every source together, to the sources page. */
export function SourceRun(context: Props) {
	const { summary } = context
	const t = useTranslations('Sources')
	const tJobs = useTranslations('Jobs')
	const format = useFormatter()
	const now = useNow()

	let source: string
	let link: (chunks: ReactNode) => ReactNode
	// The home page's line names no count.
	let updated: 'updated' | 'allUpdated' = 'updated'
	if (summary.key === 'all') {
		source = t('all')
		updated = 'allUpdated'
		link = chunks => (
			<Link href='/fuentes' className={LINK}>
				{chunks}
			</Link>
		)
	} else {
		const { label, homepage } = SOURCES[summary.key]
		source = label
		link = chunks => (
			<a href={homepage} target='_blank' rel='noopener' className={LINK}>
				{chunks}
				<span className='sr-only'> {tJobs('newTab')}</span>
			</a>
		)
	}
	const values = { source, count: summary.count, time: format.relativeTime(new Date(summary.startedAt), now), link }

	const failed = summary.failed

	return (
		<li className='flex items-center gap-2'>
			<span aria-hidden className={cn('size-2 shrink-0 rounded-full', { 'bg-destructive': failed, 'bg-primary': !failed })} />
			{/* One flex item: otherwise the gap would also split the link from the text after it. */}
			<span>
				<Render value={failed}>
					<Render.If>{t.rich('failed', values)}</Render.If>
					<Render.Else>{t.rich(updated, values)}</Render.Else>
				</Render>
			</span>
		</li>
	)
}
