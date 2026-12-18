'use client'

import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import Render from '@components/render'
import Icon from '@components/ui/icon'
import { Skeleton } from '@components/ui/skeleton'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { SOURCES } from '@lib/sources'
import Sources from '@models/sources'
import cn from '@utils/cn'

/**
 * When each source last updated. It keeps a stalled ingestion in view (say, the token that starts
 * the ingest expired). While it loads it shows a placeholder line; if it fails, nothing: the list matters more.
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
					{data?.runs.map(run => (
						<SourceRun key={run.source} run={run} />
					))}
				</ul>
			</Render.If>
		</div>
	)
}

type Props = { run: ScraperLog }

function SourceRun(context: Props) {
	const { run } = context
	const t = useTranslations('Sources')
	const tJobs = useTranslations('Jobs')
	const format = useFormatter()
	const now = useNow()
	const { label, homepage } = SOURCES[run.source]
	const values = {
		source: label,
		count: run.jobs_upserted,
		time: format.relativeTime(new Date(run.started_at), now),
		link: (chunks: ReactNode) => (
			<a
				href={homepage}
				target='_blank'
				rel='noopener'
				className='inline-flex items-center gap-0.5 rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
				{chunks}
				<Icon icon='lucide:external-link' aria-hidden className='size-3' />
				<span className='sr-only'> {tJobs('newTab')}</span>
			</a>
		)
	}

	const failed = run.status === 'error'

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
