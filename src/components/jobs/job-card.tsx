'use client'

import { useSyncExternalStore } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import Render from '@components/render'
import { JobMeta } from '@components/jobs/job-meta'
import { JobSheet } from '@components/jobs/job-sheet'
import Icon from '@components/ui/icon'
import { SOURCES } from '@lib/sources'
import cn from '@utils/cn'

import type { LatinAmericaId } from '@lib/countries'
import type { Job } from '@lib/schemas/job'

const DAY_MS = 24 * 60 * 60 * 1000

// Nothing to listen to: useSyncExternalStore is only here to give the server and the browser different values.
const subscribeToNothing = () => () => {}

type Props = { job: Job; now: Date; selectedTechs: string[]; country?: LatinAmericaId; opened: boolean; onOpen: (job: Job) => void }

/**
 * `selectedTechs`: the technology filter, whose matches the card lists first and highlights. `country`: the country
 * filter, which leads the job's country list (none is Spain). `opened`: the reader has already opened the original
 * posting from the details, which call `onOpen`; the "via" link does not count.
 */
export function JobCard(context: Props) {
	const { job, now, selectedTechs, country, opened, onOpen } = context
	const t = useTranslations('Jobs')
	const format = useFormatter()
	const locale = useLocale()
	const published = new Date(job.published_at)
	const publishedAgo = t('published', { time: format.relativeTime(published, now) })

	// The full date in the reader's time zone, which only the browser knows. The server renders no title and
	// the browser adds it right after hydration: a server-rendered title would stay in the server's time zone.
	const localDate = useSyncExternalStore(
		subscribeToNothing,
		() => published.toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' }),
		() => undefined
	)

	// Jobs from the last 24 hours take the brand colour: freshness is what this list is about.
	const isRecent = now.getTime() - published.getTime() < DAY_MS

	return (
		// The tint reaches past the text on both sides, so the text stays in line with the other cards.
		<article className={cn('-mx-3 px-3 py-4', { 'bg-opened/8': opened })}>
			<div className='grid min-w-0 gap-1'>
				<h2 data-tour='JOB' className='text-base leading-snug font-medium text-pretty'>
					<JobSheet job={job} publishedAgo={publishedAgo} selectedTechs={selectedTechs} country={country} onOpen={onOpen} />
				</h2>
				<JobMeta job={job} selectedTechs={selectedTechs} country={country}>
					<p className={cn('flex items-center gap-1.5 text-sm', { 'font-medium text-primary': isRecent, 'text-muted-foreground': !isRecent })}>
						<Icon icon='lucide:calendar' aria-hidden className='size-4 shrink-0' />
						<time dateTime={job.published_at} title={localDate}>
							{publishedAgo}
						</time>
					</p>
				</JobMeta>
				<p className='flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm text-muted-foreground'>
					<Render.If value={opened}>
						<span className='inline-flex items-center gap-1.5 font-medium text-opened'>
							<Icon icon='lucide:eye' aria-hidden className='size-4' />
							<span>{t('opened')}</span>
						</span>
					</Render.If>
					<span>
						{t.rich('via', {
							source: SOURCES[job.source].label,
							link: chunks => (
								<a
									href={job.url}
									target='_blank'
									rel='noopener'
									className='inline-flex items-center gap-0.5 rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
									{chunks}
									<Icon icon='lucide:external-link' aria-hidden className='size-3' />
									<span className='sr-only'> {t('newTab')}</span>
								</a>
							)
						})}
					</span>
				</p>
			</div>
		</article>
	)
}
