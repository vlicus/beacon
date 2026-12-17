'use client'

import { useEffect, useId, useRef, type FormEvent } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import Render from '@components/render'
import { TechFilter } from '@components/jobs/tech-filter'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { Input } from '@components/ui/input'
import { Label } from '@components/ui/label'
import { Select } from '@components/ui/select'
import { usePickOnClose } from '@hooks/use-pick-on-close'
import { filtersToQuery, type JobFilters } from '@lib/api'
import { LEVELS } from '@lib/schemas/job'
import { SinceSchema } from '@lib/schemas/jobs-query'

/** Minimum yearly salary options, in EUR. */
const SALARY_STEPS = [30_000, 40_000, 50_000, 60_000, 80_000, 100_000]

type Level = JobFilters['level'][number]

type Props = { filters: JobFilters }

/** The filters live in the URL: changing one pushes a history entry, and the list follows. */
export function SearchForm(context: Props) {
	const { filters } = context
	const t = useTranslations('Jobs')
	const format = useFormatter()
	const id = useId()
	const queryInput = useRef<HTMLInputElement>(null)

	// Back and forward change the URL without remounting the form, so keep the box in step.
	useEffect(() => {
		if (queryInput.current) queryInput.current.value = filters.q
	}, [filters.q])

	function apply(change: Partial<JobFilters>) {
		let url = window.location.pathname
		const query = filtersToQuery({ ...filters, ...change })
		if (query) url += `?${query}`
		// Next keeps useSearchParams in step with pushState, without a server round trip.
		window.history.pushState(null, '', url)
	}

	function search(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		apply({ q: String(new FormData(event.currentTarget).get('q') ?? '').trim() })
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

	let salaryNote
	if (filters.salary) salaryNote = `${id}-salary-note`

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

			<div className='flex flex-wrap items-start gap-x-4 gap-y-3'>
				<TechFilter value={filters.tech} onChange={tech => apply({ tech })} />

				<div className='grid gap-1.5'>
					<Label htmlFor={`${id}-level`}>{t('levelLabel')}</Label>
					<Select multiple {...levelPick}>
						<Select.Trigger id={`${id}-level`} className='cursor-pointer w-44'>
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
						<Select.Trigger id={`${id}-since`} className='cursor-pointer w-44'>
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
						<Select.Trigger id={`${id}-salary`} aria-describedby={salaryNote} className='cursor-pointer w-44'>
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
					<p id={salaryNote} className='text-sm text-muted-foreground'>
						{t('salaryNote')}
					</p>
				</Render.If>
			</Render>
		</form>
	)
}
