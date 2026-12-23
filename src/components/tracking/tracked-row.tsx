'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import { Tooltip } from '@components/ui/tooltip'

import type { TrackedJob, TrackingStatus } from '@lib/schemas/tracking'

type Action = TrackingStatus | 'REMOVE'

/** What each status offers, the likeliest first. */
const ACTIONS: Record<TrackingStatus, Action[]> = {
	OPENED: ['APPLIED', 'ARCHIVED', 'REMOVE'],
	APPLIED: ['ARCHIVED', 'OPENED', 'REMOVE'],
	ARCHIVED: ['APPLIED', 'OPENED', 'REMOVE']
}

type Props = { job: TrackedJob; now: Date; heading?: 'h2' | 'h3'; onStatus: (status: TrackingStatus) => void; onRemove: () => void }

/** One tracked job, with a button for each thing to do with it. */
export function TrackedRow(context: Props) {
	const { job, now, heading: Heading = 'h3', onStatus, onRemove } = context
	const t = useTranslations('Tracking')
	const tJobs = useTranslations('Jobs')
	const format = useFormatter()
	// `now` moves once a minute, so a change just made can be newer: without this it reads as in the future.
	const changedAt = new Date(job.updated_at)
	const time = format.relativeTime(changedAt, Math.max(now.getTime(), changedAt.getTime()))

	function run(action: Action) {
		if (action === 'REMOVE') onRemove()
		else onStatus(action)
	}

	return (
		<article className='flex flex-wrap items-center gap-x-6 gap-y-3 py-4'>
			<div className='grid min-w-0 flex-1 basis-64 gap-1'>
				{/* The saved link: the job may be gone from Beacon. */}
				<Heading className='text-base leading-snug font-medium text-pretty'>
					<a
						href={job.url}
						target='_blank'
						rel='noopener'
						className='rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50'>
						{job.title}
						<span className='sr-only'> {tJobs('newTab')}</span>
					</a>
				</Heading>
				<p className='text-sm text-muted-foreground'>
					{job.company} · {t(`changed.${job.status}`, { time })}
				</p>
			</div>
			<Tooltip.Provider>
				<div className='flex flex-wrap items-center gap-2'>
					{ACTIONS[job.status].map(action => {
						// Only the question this page asks stands out: did you apply?
						let variant: 'default' | 'outline' = 'outline'
						if (job.status === 'OPENED' && action === 'APPLIED') variant = 'default'
						return (
							<Tooltip key={action}>
								<Tooltip.Trigger
									render={
										<Button
											variant={variant}
											aria-label={`${t(`actions.${action}`)}: ${job.title}`}
											aria-description={t(`tips.${action}`)}
											onClick={() => run(action)}
										/>
									}>
									{t(`actions.${action}`)}
								</Tooltip.Trigger>
								<Tooltip.Content>{t(`tips.${action}`)}</Tooltip.Content>
							</Tooltip>
						)
					})}
				</div>
			</Tooltip.Provider>
		</article>
	)
}
