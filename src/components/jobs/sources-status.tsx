'use client'

import { useQuery } from '@tanstack/react-query'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import { fetchSources } from '@lib/api'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { SOURCES } from '@lib/sources'
import { cn } from '@lib/utils'

/**
 * When each source last updated. It keeps a stalled ingestion in view (GitHub pauses the cron of an
 * inactive repo). While it loads or if it fails it shows nothing: the list matters more.
 */
export function SourcesStatus() {
	const t = useTranslations('Sources')
	const { data } = useQuery({ queryKey: ['sources'], queryFn: ({ signal }) => fetchSources(signal) })

	// An empty <ul> with a name reads as "list, 0 items": until there are runs, only hold the line.
	if (!data?.runs.length) return <div className='min-h-5' />

	return (
		<ul aria-label={t('label')} className='flex min-h-5 flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground'>
			{data.runs.map(run => (
				<SourceRun key={run.source} run={run} />
			))}
		</ul>
	)
}

type Props = { run: ScraperLog }

function SourceRun(context: Props) {
	const { run } = context
	const t = useTranslations('Sources')
	const format = useFormatter()
	const now = useNow()
	const values = {
		source: SOURCES[run.source].label,
		count: run.jobs_upserted,
		time: format.relativeTime(new Date(run.started_at), now)
	}

	let text = t('updated', values)
	let dot = 'bg-primary'
	if (run.status === 'error') {
		text = t('failed', values)
		dot = 'bg-destructive'
	}

	return (
		<li className='flex items-center gap-2'>
			<span aria-hidden className={cn('size-2 rounded-full', dot)} />
			{text}
		</li>
	)
}
