'use client'

import { useId } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Render from '@components/render'
import { UncategorizedBadge } from '@components/jobs/uncategorized-badge'
import Badge from '@components/ui/badge'
import { Button, buttonVariants } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { Sheet } from '@components/ui/sheet'
import { cardTechs, descriptionBlocks, formatSalary, jobPlaces, type DescriptionBlock } from '@lib/job-display'
import { shareText } from '@lib/share'
import { SITE_URL } from '@lib/site'
import { SOURCES } from '@lib/sources'
import { showToast } from '@lib/toasts'
import cn from '@utils/cn'

import type { ComponentProps, ReactNode } from 'react'
import type { LatinAmericaId } from '@lib/countries'
import type { Job } from '@lib/schemas/job'

type Props = { job: Job; publishedAgo: string; selectedTechs: string[]; country?: LatinAmericaId; onOpen: (job: Job) => void }
type BadgeVariant = ComponentProps<typeof Badge>['variant']

/** Countries or cities listed before the rest fold away: a job can be open to more than a hundred countries. */
const PLACES_SHOWN = 6

const SECTION_TITLE = 'flex items-center gap-2 text-base font-semibold before:h-4 before:w-1 before:rounded-full before:bg-primary'

/**
 * The job's title, which opens its details in a side sheet: the three facts that decide a click first (salary, level,
 * work mode), then the description, then what the card already showed, with every country and technology.
 */
export function JobSheet(context: Props) {
	const { job, publishedAgo, selectedTechs, country, onOpen } = context
	const t = useTranslations('Jobs')
	const locale = useLocale()
	const id = useId()
	const source = SOURCES[job.source].label
	// The browser's own Intl uses the reader's time zone; next-intl's would use the server's.
	const published = new Date(job.published_at).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' })

	const salary = formatSalary(job, locale)
	let level
	if (job.levels.length > 0) level = job.levels.map(item => t(`levels.${item}`)).join(', ')
	let workMode
	if (job.work_mode !== 'UNKNOWN') workMode = t(`workMode.${job.work_mode}`)
	const facts = [
		{ key: 'salary', icon: 'lucide:banknote', label: t('salaryLabel'), value: salary, wide: true },
		{ key: 'level', icon: 'lucide:signal', label: t('levelLabel'), value: level, wide: false },
		{ key: 'mode', icon: 'lucide:laptop', label: t('workModeLabel'), value: workMode, wide: false }
	] as const

	const places = jobPlaces(job, Infinity, country, locale)
	let shownPlaces = t('anywhere')
	let hiddenPlaces: string[] = []
	if (places) {
		shownPlaces = places.names.slice(0, PLACES_SHOWN).join(', ')
		hiddenPlaces = places.names.slice(PLACES_SHOWN)
	}
	// An on-site, hybrid or unstated job in Spain is at its cities, not open to them.
	let placesLabel = t('openToLabel')
	let morePlaces = t('morePlaces', { count: hiddenPlaces.length })
	if (places?.kind === 'cities') {
		placesLabel = t('placeLabel')
		morePlaces = t('moreCities', { count: hiddenPlaces.length })
	}
	// A company board has no categories: no empty "Categories" for its jobs.
	const hasCategories = job.tags.length > 0 || SOURCES[job.source].techCategories !== undefined
	// A technology the reader searched for is filled with the brand colour; the rest are outlined, as on the card.
	const techItems = cardTechs(job.technologies, selectedTechs, Infinity).map(tech => {
		let variant: BadgeVariant = 'outline'
		if (tech.selected) variant = 'default'
		return { key: tech.id, label: tech.label, variant }
	})
	const blocks = descriptionBlocks(job.description)

	async function share() {
		const result = await shareText(job.title, t('shareText', { title: job.title, company: job.company, url: job.url, site: SITE_URL }))
		if (result === 'COPIED') showToast({ title: t('shareCopied') })
		if (result === 'FAILED') showToast({ title: t('shareFailed') })
	}

	return (
		<Sheet
			onOpenChange={(_, details) => {
				// A popover opened by hover holds no focus, so the sheet gets its Escape first: stay open and pass the key on to it.
				// Not the tour's: that one is behind the sheet and waits for it to close.
				if (details.reason !== 'escape-key' || !document.querySelector('[data-slot=popover-content]:not([data-tour-popover])')) return
				details.cancel()
				details.allowPropagation()
			}}>
			<Sheet.Trigger className='cursor-pointer rounded-sm text-left underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50'>
				{job.title}
			</Sheet.Trigger>
			<Sheet.Content closeLabel={t('close')} className='overflow-y-auto motion-reduce:transition-none data-[side=right]:w-full data-[side=right]:sm:max-w-xl'>
				<Sheet.Header className='pr-12 pb-0'>
					<Sheet.Title className='text-lg leading-snug text-pretty'>{job.title}</Sheet.Title>
					<Sheet.Description>{job.company}</Sheet.Description>
					<p className='flex items-center gap-1.5 text-sm text-muted-foreground'>
						<Icon icon='lucide:calendar' aria-hidden className='size-4 shrink-0' />
						{publishedAgo}
					</p>
				</Sheet.Header>

				<div className='grid gap-8 px-4 pb-2'>
					<div className='grid gap-2'>
						<dl className='grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-primary/25 bg-primary/5 p-3 sm:grid-cols-[1.4fr_1fr_1fr]'>
							{facts.map(fact => (
								// The icon sits in the padding: a dl's div may hold only its dt and dd.
								<div key={fact.key} className={cn('relative grid min-h-8 content-start gap-0.5 pl-10', { 'col-span-2 sm:col-span-1': fact.wide })}>
									<dt className='text-xs text-muted-foreground'>
										<span aria-hidden className='absolute top-0 left-0 grid size-8 place-items-center rounded-md bg-primary/10 text-primary'>
											<Icon icon={fact.icon} className='size-4' />
										</span>
										{fact.label}
									</dt>
									<Render value={fact.value}>
										<Render.If>
											<dd className='font-medium'>{fact.value}</dd>
										</Render.If>
										<Render.Else>
											<dd className='text-muted-foreground'>{t('notStated')}</dd>
										</Render.Else>
									</Render>
								</div>
							))}
						</dl>
						<Render.If value={job.work_mode === 'UNKNOWN'}>
							<p className='text-sm text-muted-foreground'>{t('workModeUnknownHint')}</p>
						</Render.If>
					</div>

					<Render value={blocks.length}>
						<Render.If>
							<section aria-labelledby={`${id}-description`} className='grid gap-3'>
								<h3 id={`${id}-description`} className={SECTION_TITLE}>
									{t('descriptionTitle')}
								</h3>
								<div className='grid gap-3 text-base leading-relaxed text-pretty'>
									{blocks.map((block, index) => (
										<DescriptionPart key={index} block={block} />
									))}
								</div>
							</section>
						</Render.If>
					</Render>

					<section aria-labelledby={`${id}-details`} className='grid gap-4 border-t pt-6'>
						<h3 id={`${id}-details`} className={SECTION_TITLE}>
							{t('detailsTitle')}
						</h3>
						<dl className='grid gap-4'>
							<Detail label={placesLabel}>
								<p>{shownPlaces}</p>
								<Render value={hiddenPlaces.length}>
									<Render.If>
										<details className='group'>
											<summary className='flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden'>
												{morePlaces}
												<Icon
													icon='lucide:chevron-down'
													aria-hidden
													className='size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none'
												/>
											</summary>
											<p className='pt-1.5 text-muted-foreground'>{hiddenPlaces.join(', ')}</p>
										</details>
									</Render.If>
								</Render>
							</Detail>
							<Render.If value={hasCategories}>
								<Detail label={t('categoriesLabel')}>
									<Render value={job.tags.length}>
										<Render.If>
											<BadgeList items={job.tags.map(category => ({ key: category, label: category, variant: 'secondary' }))} />
										</Render.If>
										<Render.Else>
											<UncategorizedBadge source={job.source} />
										</Render.Else>
									</Render>
								</Detail>
							</Render.If>
							<Render value={techItems.length}>
								<Render.If>
									<Detail label={t('techLabel')}>
										<BadgeList items={techItems} />
									</Detail>
								</Render.If>
							</Render>
							<Detail label={t('sinceLabel')}>
								<p>{published}</p>
							</Detail>
						</dl>
					</section>
				</div>

				{/* Stays in view however long the description is. */}
				<Sheet.Footer className='sticky bottom-0 flex-row flex-wrap border-t bg-popover'>
					<a
						href={job.url}
						target='_blank'
						rel='noopener'
						className={buttonVariants({ className: 'flex-auto' })}
						onClick={() => onOpen(job)}
						onAuxClick={event => {
							// The middle button opens it in a tab too; the right one only opens a menu.
							if (event.button === 1) onOpen(job)
						}}>
						{t('openJob', { source })}
						<Icon icon='lucide:external-link' aria-hidden />
						<span className='sr-only'> {t('newTab')}</span>
					</a>
					<Button variant='outline' className='flex-auto border-input sm:flex-none' onClick={share}>
						<Icon icon='lucide:share' aria-hidden />
						{t('share')}
					</Button>
				</Sheet.Footer>
			</Sheet.Content>
		</Sheet>
	)
}

function DescriptionPart(context: { block: DescriptionBlock }) {
	const { block } = context
	if (block.type === 'heading') return <h4 className='pt-2 font-semibold text-primary'>{block.text}</h4>
	if (block.type === 'paragraph') return <p className='whitespace-pre-line'>{block.text}</p>
	let List: 'ul' | 'ol' = 'ul'
	if (block.ordered) List = 'ol'
	return (
		<List className={cn('grid gap-1.5 pl-5 marker:text-primary', { 'list-decimal': block.ordered, 'list-disc': !block.ordered })}>
			{block.items.map((item, index) => (
				<li key={index} className={cn({ 'ml-5 list-[circle]': item.nested })}>
					{item.text}
				</li>
			))}
		</List>
	)
}

function Detail(context: { label: string; children: ReactNode }) {
	const { label, children } = context
	return (
		<div className='grid gap-1.5'>
			<dt className='text-xs text-muted-foreground'>{label}</dt>
			<dd className='grid gap-1.5'>{children}</dd>
		</div>
	)
}

function BadgeList(context: { items: { key: string; label: string; variant: BadgeVariant }[] }) {
	const { items } = context
	return (
		<ul className='flex flex-wrap gap-1.5'>
			{items.map(item => (
				<li key={item.key}>
					<Badge variant={item.variant}>{item.label}</Badge>
				</li>
			))}
		</ul>
	)
}
