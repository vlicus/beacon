'use client'

import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import Render from '@components/render'
import { Skeleton } from '@components/ui/skeleton'
import { SOURCES } from '@lib/sources'
import Sources, { type RunSummary } from '@models/sources'
import cn from '@utils/cn'

/**
 * When each source last updated: Himalayas, and the company boards together. It keeps a stalled ingestion in view (say,
 * the token that starts the ingest expired). While it loads it shows a placeholder line; if it fails, nothing: the list matters more.
 */
export function SourcesStatus() {
	const t = useTranslations('Sources')
	const { data, isPending } = useQuery(Sources.queryOptions())

	return (
		// Holds one line in every state, so nothing below moves when the runs arrive.
		<div className='min-h-5'>
			<Render.If value={isPending}>
				{/* Hidden from screen readers: the job list already announces its own loading. */}
				<Skeleton aria-hidden className='my-0.5 h-4 w-64 max-w-full motion-reduce:animate-none' />
			</Render.If>
			{/* An empty <ul> with a name reads as "list, 0 items": it shows only once there are runs. */}
			<Render.If value={data?.runs.length}>
				<ul aria-label={t('label')} className='flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground'>
					{Sources.summarize(data?.runs ?? []).map(summary => (
						<SourceRun key={summary.key} summary={summary} />
					))}
				</ul>
			</Render.If>
		</div>
	)
}

type Props = { summary: RunSummary }

function SourceRun(context: Props) {
	const { summary } = context
	const t = useTranslations('Sources')
	const tJobs = useTranslations('Jobs')
	const format = useFormatter()
	const now = useNow()
	const { label, homepage } = SOURCES.himalayas

	let source = label
	let link: (chunks: ReactNode) => ReactNode = chunks => (
		<a
			href={homepage}
			target='_blank'
			rel='noopener'
			className='rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
			{chunks}
			<span className='sr-only'> {tJobs('newTab')}</span>
		</a>
	)
	// No link yet: the page that lists the company boards comes in phase E.
	if (summary.key === 'boards') {
		source = t('boards')
		link = chunks => chunks
	}
	const values = { source, key: summary.key, count: summary.count, time: format.relativeTime(new Date(summary.startedAt), now), link }

	const failed = summary.failed

	return (
		<li className='flex items-center gap-2'>
			<span aria-hidden className={cn('size-2 shrink-0 rounded-full', { 'bg-destructive': failed, 'bg-primary': !failed })} />
			{/* One flex item: otherwise the gap would also split the link from the text after it. */}
			<span>
				<Render value={failed}>
					<Render.If>{t.rich('failed', values)}</Render.If>
					<Render.Else>{t.rich('updated', values)}</Render.Else>
				</Render>
			</span>
		</li>
	)
}
