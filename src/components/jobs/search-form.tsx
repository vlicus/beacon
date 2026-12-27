'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import Render from '@components/render'
import { ChipsFilter } from '@components/jobs/chips-filter'
import Badge from '@components/ui/badge'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { Input } from '@components/ui/input'
import { Label } from '@components/ui/label'
import { Select } from '@components/ui/select'
import { usePickOnClose } from '@hooks/use-pick-on-close'
import { LOCALE_COOKIE_MAX_AGE } from '@i18n/routing'
import { COUNTRY_COOKIE, countryOptions, type LatinAmericaId } from '@lib/countries'
import { PROVINCE_IDS, PROVINCES, provinceMatches, type ProvinceId } from '@lib/provinces'
import { LEVELS, WORK_MODES } from '@lib/schemas/job'
import { SinceSchema } from '@lib/schemas/jobs-query'
import { TECH_IDS, TECHNOLOGIES, type TechId } from '@lib/technologies'
import Jobs, { type JobFilters } from '@models/jobs'
import cn from '@utils/cn'

/** Minimum yearly salary options, in EUR. */
const SALARY_STEPS = [30_000, 40_000, 50_000, 60_000, 80_000, 100_000]

type Level = JobFilters['level'][number]
type WorkMode = JobFilters['mode'][number]

type Props = { filters: JobFilters }

/** The filters live in the URL: changing one pushes a history entry, and the list follows. */
export function SearchForm(context: Props) {
	const { filters } = context
	const t = useTranslations('Jobs')
	const format = useFormatter()
	const id = useId()
	const queryInput = useRef<HTMLInputElement>(null)
	const [isOpen, setIsOpen] = useState(false)

	// Back and forward change the URL without remounting the form, so keep the box in step.
	useEffect(() => {
		if (queryInput.current) queryInput.current.value = filters.q
	}, [filters.q])

	function apply(change: Partial<JobFilters>) {
		let url = window.location.pathname
		const query = Jobs.toQuery({ ...filters, ...change })
		if (query) url += `?${query}`
		// Next keeps useSearchParams in step with pushState, without a server round trip.
		window.history.pushState(null, '', url)
	}

	function search(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		apply({ q: String(new FormData(event.currentTarget).get('q') ?? '').trim() })
	}

	const countryItems = countryOptions(useLocale()).map(option => ({ value: option.id, label: option.label }))

	// The cookie keeps the choice for the next visit, Spain included, so the proxy stops going by the IP. Outside Spain
	// every job is remote and the provinces are Spain's, so those two filters are emptied.
	function pickCountry(country: LatinAmericaId | null) {
		document.cookie = `${COUNTRY_COOKIE}=${country ?? 'ES'}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
		apply({ country: country ?? undefined, province: [], mode: [] })
	}

	const sinceItems = [{ value: null, label: t('anyDate') }, ...SinceSchema.options.map(since => ({ value: since, label: t(`since.${since}`) }))]

	// A URL (say, one an AI wrote) can ask for an amount between steps: list it so the select shows it.
	const salarySteps = [...SALARY_STEPS]
	if (filters.salary && !salarySteps.includes(filters.salary)) salarySteps.push(filters.salary)
	salarySteps.sort((a, b) => a - b)
	const salaryItems = [
		{ value: null, label: t('anySalary') },
		...salarySteps.map(amount => ({
			value: amount,
			label: t('salaryFrom', { amount: format.number(amount, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) })
		}))
	]

	// The URL lists levels in seniority order, whatever order they were picked in.
	const levelPick = usePickOnClose(filters.level, picked => apply({ level: LEVELS.filter(level => picked.includes(level)) }))

	function levelText(levels: Level[]) {
		if (levels.length === 0) return t('anyLevel')
		return LEVELS.filter(level => levels.includes(level))
			.map(level => t(`levels.${level}`))
			.join(', ')
	}

	const modePick = usePickOnClose(filters.mode, picked => apply({ mode: WORK_MODES.filter(mode => picked.includes(mode)) }))

	function modeText(modes: WorkMode[]) {
		if (modes.length === 0) return t('anyMode')
		return WORK_MODES.filter(mode => modes.includes(mode))
			.map(mode => t(`workMode.${mode}`))
			.join(', ')
	}

	let salaryNote
	if (filters.salary) salaryNote = `${id}-salary-note`

	// Remote jobs are open to every province, so they pass that filter: say so, or they look like a bug.
	const showsRemote = filters.mode.length === 0 || filters.mode.includes('REMOTE')
	let provinceNote
	if (!filters.country && filters.province.length > 0 && showsRemote) provinceNote = `${id}-province-note`

	// Outside Spain both filters stay in place, fixed: every job is remote, and the provinces are Spain's.
	const outsideSpain = Boolean(filters.country)
	let modeValue = modePick.value
	let provinceValue = filters.province
	let provincePlaceholder = t('provincePlaceholder')
	if (outsideSpain) {
		modeValue = ['REMOTE']
		provinceValue = []
		provincePlaceholder = t('provinceSpainOnly')
	}

	// Kinds of filter in use, for the button that unfolds them on a phone. The country does not count: it stays in sight.
	const inUse = [
		!outsideSpain && filters.province.length > 0,
		!outsideSpain && filters.mode.length > 0,
		filters.tech.length > 0,
		filters.level.length > 0,
		Boolean(filters.since),
		Boolean(filters.salary)
	].filter(Boolean).length

	// On a phone the filters would push every job off the first screen, so all but the country start folded.
	const folded = { 'max-sm:hidden': !isOpen }

	return (
		<form role='search' onSubmit={search} className='grid gap-3'>
			<div className='grid gap-1.5'>
				<Label htmlFor={`${id}-q`}>{t('searchLabel')}</Label>
				<div className='flex gap-2'>
					<Input
						id={`${id}-q`}
						ref={queryInput}
						name='q'
						type='search'
						defaultValue={filters.q}
						maxLength={100}
						placeholder={t('searchPlaceholder')}
						enterKeyHint='search'
						// The × button, Escape or deleting the text empties the box: show every job again without waiting for Search.
						onChange={event => {
							if (!event.currentTarget.value && filters.q) apply({ q: '' })
						}}
					/>
					<Button type='submit'>
						<Icon icon='lucide:search' aria-hidden />
						{t('searchButton')}
					</Button>
				</div>
			</div>

			{/* Where: the country, and in Spain its provinces and work modes (everything is remote elsewhere). */}
			<div className='flex flex-wrap items-start gap-x-4 gap-y-3'>
				<div data-tour='FILTERS' className='grid gap-1.5'>
					<Label htmlFor={`${id}-country`}>{t('countryLabel')}</Label>
					<Select items={countryItems} value={filters.country ?? null} onValueChange={pickCountry}>
						{/* Narrower on the smallest phones, so the Filtros button fits beside it. */}
						<Select.Trigger id={`${id}-country`} className='cursor-pointer w-44 max-[359px]:w-40 min-[360px]:pointer-coarse:w-52'>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{countryItems.map(item => (
									<Select.Item key={item.label} value={item.value}>
										{item.label}
									</Select.Item>
								))}
							</Select.Group>
						</Select.Content>
					</Select>
				</div>

				<Button
					variant='outline'
					className='self-end border-input sm:hidden'
					aria-expanded={isOpen}
					aria-controls={`${id}-where ${id}-what`}
					onClick={() => setIsOpen(!isOpen)}>
					{t('filtersButton')}
					<Render.If value={inUse > 0}>
						<Badge aria-hidden className='px-1.5 tabular-nums'>
							{inUse}
						</Badge>
						<span className='sr-only'> {t('filtersInUse', { count: inUse })}</span>
					</Render.If>
					<Icon icon='lucide:chevron-down' aria-hidden className={cn('transition-transform motion-reduce:transition-none', { 'rotate-180': isOpen })} />
				</Button>

				<div id={`${id}-where`} className={cn('contents', folded)}>
					<ChipsFilter
						items={PROVINCE_IDS}
						// In Spanish in both languages: the names the reader knows them by.
						itemLabel={(province: ProvinceId) => PROVINCES[province].label}
						filter={provinceMatches}
						value={provinceValue}
						onChange={province => apply({ province })}
						disabled={outsideSpain}
						texts={{
							label: t('provinceLabel'),
							placeholder: provincePlaceholder,
							empty: t('provinceEmpty'),
							clear: t('clearProvinces'),
							remove: province => t('removeProvince', { province }),
							more: count => t('moreProvinces', { count })
						}}
						describedBy={provinceNote}
					/>

					<div className='grid gap-1.5'>
						<Label htmlFor={`${id}-mode`}>{t('workModeLabel')}</Label>
						<Select multiple {...modePick} value={modeValue} disabled={outsideSpain}>
							<Select.Trigger id={`${id}-mode`} className='cursor-pointer w-44 pointer-coarse:w-50'>
								<Select.Value>{(modes: WorkMode[]) => modeText(modes)}</Select.Value>
							</Select.Trigger>
							<Select.Content>
								<Select.Group>
									{WORK_MODES.map(mode => (
										<Select.Item key={mode} value={mode}>
											{t(`workMode.${mode}`)}
										</Select.Item>
									))}
								</Select.Group>
							</Select.Content>
						</Select>
					</div>
				</div>
			</div>

			{/* What: the job itself. A row of its own, so picking a country never moves these. */}
			<div id={`${id}-what`} className={cn('flex flex-wrap items-start gap-x-4 gap-y-3', folded)}>
				<ChipsFilter
					items={TECH_IDS}
					itemLabel={(tech: TechId) => TECHNOLOGIES[tech].label}
					value={filters.tech}
					onChange={tech => apply({ tech })}
					texts={{
						label: t('techLabel'),
						placeholder: t('techPlaceholder'),
						empty: t('techEmpty'),
						clear: t('clearTechs'),
						remove: tech => t('removeTech', { tech }),
						more: count => t('moreTechs', { count })
					}}
				/>

				<div className='grid gap-1.5'>
					<Label htmlFor={`${id}-level`}>{t('levelLabel')}</Label>
					<Select multiple {...levelPick}>
						<Select.Trigger id={`${id}-level`} className='cursor-pointer w-44 pointer-coarse:w-50'>
							<Select.Value>{(levels: Level[]) => levelText(levels)}</Select.Value>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{LEVELS.map(level => (
									<Select.Item key={level} value={level}>
										{t(`levels.${level}`)}
									</Select.Item>
								))}
							</Select.Group>
						</Select.Content>
					</Select>
				</div>

				<div className='grid gap-1.5'>
					<Label htmlFor={`${id}-since`}>{t('sinceLabel')}</Label>
					<Select items={sinceItems} value={filters.since ?? null} onValueChange={since => apply({ since: since ?? undefined })}>
						<Select.Trigger id={`${id}-since`} className='cursor-pointer w-44 pointer-coarse:w-50'>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{sinceItems.map(item => (
									<Select.Item key={item.label} value={item.value}>
										{item.label}
									</Select.Item>
								))}
							</Select.Group>
						</Select.Content>
					</Select>
				</div>

				<div className='grid gap-1.5'>
					<Label htmlFor={`${id}-salary`}>{t('salaryLabel')}</Label>
					<Select items={salaryItems} value={filters.salary ?? null} onValueChange={salary => apply({ salary: salary ?? undefined })}>
						<Select.Trigger id={`${id}-salary`} aria-describedby={salaryNote} className='cursor-pointer w-44 pointer-coarse:w-50'>
							<Select.Value />
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{salaryItems.map(item => (
									<Select.Item key={item.label} value={item.value}>
										{item.label}
									</Select.Item>
								))}
							</Select.Group>
						</Select.Content>
					</Select>
				</div>
			</div>

			<Render value={filters.salary}>
				<Render.If>
					<p id={salaryNote} className={cn('text-sm text-muted-foreground', folded)}>
						{t('salaryNote')}
					</p>
				</Render.If>
			</Render>
			<Render value={provinceNote}>
				<Render.If>
					<p id={provinceNote} className={cn('text-sm text-muted-foreground', folded)}>
						{t('provinceNote')}
					</p>
				</Render.If>
			</Render>
		</form>
	)
}
