'use client'

import { Fragment } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Render from '@components/render'
import Badge from '@components/ui/badge'
import Icon, { type IconType } from '@components/ui/icon'
import { UncategorizedBadge } from '@components/jobs/uncategorized-badge'
import { cardTechs, formatSalary, shortLocation } from '@lib/job-display'
import type { Job } from '@lib/schemas/job'
type Props = { job: Job; selectedTechs: string[] }

/**
 * The card's summary under the title: company and where it's open to, the facts the Sheet leads with (salary, level,
 * work mode; a missing one is left out), then badges for the categories and technologies.
 */
export function JobMeta(context: Props) {
	const { job, selectedTechs } = context
	const t = useTranslations('Jobs')
	const locale = useLocale()

	const places = shortLocation(job.location)
	let where = t('openToWorld')
	if (places) where = t('openTo', { places: places.names.join(', '), more: places.more })
	const line = `${job.company} · ${where}`

	const facts: { key: string; icon: IconType; text: string }[] = []
	const salary = formatSalary(job, locale)
	if (salary) facts.push({ key: 'salary', icon: 'lucide:banknote', text: t('salaryPerYear', { salary }) })
	if (job.levels.length > 0) facts.push({ key: 'level', icon: 'lucide:signal', text: job.levels.map(level => t(`levels.${level}`)).join(', ') })
	if (job.work_mode !== 'UNKNOWN') facts.push({ key: 'mode', icon: 'lucide:laptop', text: t(`workMode.${job.work_mode}`) })

	return (
		<Fragment>
			<p className='text-sm text-muted-foreground'>{line}</p>
			<Render value={facts.length}>
				<Render.If>
					<ul className='flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-sm'>
						{facts.map(fact => (
							<li key={fact.key} className='inline-flex items-center gap-1.5'>
								<Icon icon={fact.icon} aria-hidden className='size-4 shrink-0 text-primary' />
								{fact.text}
							</li>
						))}
					</ul>
				</Render.If>
			</Render>
			<ul className='flex flex-wrap gap-1.5 pt-1'>
				{job.tags.map(category => (
					<li key={`category-${category}`}>
						<Badge variant='secondary'>{category}</Badge>
					</li>
				))}
				<Render value={job.tags.length}>
					<Render.Else>
						<li>
							<UncategorizedBadge source={job.source} />
						</li>
					</Render.Else>
				</Render>
				{cardTechs(job.technologies, selectedTechs).map(tech => {
					// A technology the reader searched for is filled with the brand colour; the rest are outlined.
					let variant: 'default' | 'outline' = 'outline'
					if (tech.selected) variant = 'default'
					return (
						<li key={`tech-${tech.id}`}>
							<Badge variant={variant}>{tech.label}</Badge>
						</li>
					)
				})}
			</ul>
		</Fragment>
	)
}
