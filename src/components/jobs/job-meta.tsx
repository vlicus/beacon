'use client'

import { Fragment, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Render from '@components/render'
import Badge from '@components/ui/badge'
import Icon, { type IconType } from '@components/ui/icon'
import { UncategorizedBadge } from '@components/jobs/uncategorized-badge'
import { cardTechs, formatSalary, jobPlaces } from '@lib/job-display'
import { SOURCES } from '@lib/sources'
import cn from '@utils/cn'
import type { LatinAmericaId } from '@lib/countries'
import type { Job } from '@lib/schemas/job'
type Props = { job: Job; selectedTechs: string[]; country?: LatinAmericaId; children?: ReactNode }

/**
 * The card's summary under the title: company and where it is or is open to, the facts the Sheet leads with (salary,
 * level, work mode; a missing salary or level is left out, a missing work mode is said in grey), then badges for the
 * categories and technologies. `children` go right under the company.
 */
export function JobMeta(context: Props) {
	const { job, selectedTechs, country, children } = context
	const t = useTranslations('Jobs')
	const locale = useLocale()

	const places = jobPlaces(job, 3, country, locale)
	let where = t('openToWorld')
	if (places?.kind === 'openTo') where = t('openTo', { places: places.names.join(', '), more: places.more })
	if (places?.kind === 'cities') where = t('cities', { places: places.names.join(', '), more: places.more })
	const line = `${job.company} · ${where}`

	const facts: { key: string; icon: IconType; text: string; muted?: boolean }[] = []
	const salary = formatSalary(job, locale)
	if (salary) facts.push({ key: 'salary', icon: 'lucide:banknote', text: t('salaryPerYear', { salary }) })
	if (job.levels.length > 0) facts.push({ key: 'level', icon: 'lucide:signal', text: job.levels.map(level => t(`levels.${level}`)).join(', ') })
	if (job.work_mode === 'UNKNOWN') facts.push({ key: 'mode', icon: 'lucide:laptop', text: t('workModeUnknown'), muted: true })
	else facts.push({ key: 'mode', icon: 'lucide:laptop', text: t(`workMode.${job.work_mode}`) })

	// Only a source with categories lists jobs without one; a company board has none, and leaves no empty badge.
	const uncategorized = job.tags.length === 0 && SOURCES[job.source].techCategories !== undefined
	const techs = cardTechs(job.technologies, selectedTechs)
	const hasBadges = job.tags.length > 0 || uncategorized || techs.length > 0

	return (
		<Fragment>
			{/* Browsers name a few countries differently from the server ("Hong Kong", "RAE de Hong Kong (China)"): the server's name stays. */}
			<p suppressHydrationWarning className='text-sm text-muted-foreground'>
				{line}
			</p>
			{children}
			<Render value={facts.length}>
				<Render.If>
					<ul className='flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-sm'>
						{facts.map(fact => (
							<li key={fact.key} className={cn('inline-flex items-center gap-1.5', { 'text-muted-foreground': fact.muted })}>
								<Icon icon={fact.icon} aria-hidden className={cn('size-4 shrink-0', { 'text-primary': !fact.muted })} />
								{fact.text}
							</li>
						))}
					</ul>
				</Render.If>
			</Render>
			<Render.If value={hasBadges}>
				<ul className='flex flex-wrap gap-1.5 pt-1'>
					{job.tags.map(category => (
						<li key={`category-${category}`}>
							<Badge variant='secondary'>{category}</Badge>
						</li>
					))}
					<Render.If value={uncategorized}>
						<li>
							<UncategorizedBadge source={job.source} />
						</li>
					</Render.If>
					{techs.map(tech => {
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
			</Render.If>
		</Fragment>
	)
}
