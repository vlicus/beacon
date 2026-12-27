'use client'

import { useTranslations } from 'next-intl'
import { Tooltip } from '@components/ui/tooltip'

export type Column = { label: string; visitors: number; pageviews: number }

type Props = { title: string; columns: Column[] }

/** Visitors over time. The columns are drawn for the eye; the same numbers are in the table below them. */
export function VisitsChart(context: Props) {
	const { title, columns } = context
	const t = useTranslations('Panel')
	// At least 1, for a period with no visits.
	const top = Math.max(1, ...columns.map(column => column.visitors))

	return (
		<figure>
			<figcaption className='text-sm font-medium'>{title}</figcaption>
			<div aria-hidden className='mt-3'>
				<p className='text-xs text-muted-foreground tabular-nums'>{top}</p>
				<Tooltip.Provider delay={0}>
					<div className='flex h-32 gap-0.5 border-y border-border'>
						{columns.map(column => (
							<Tooltip key={column.label}>
								<Tooltip.Trigger render={<div className='group flex h-full min-w-0 flex-1 items-end justify-center' />}>
									<div
										className='w-full max-w-6 rounded-t-sm bg-primary group-hover:opacity-75'
										style={{ height: `${(column.visitors / top) * 100}%` }}
									/>
								</Tooltip.Trigger>
								<Tooltip.Content>
									<strong>{t('totals', column)}</strong>
									<br />
									{column.label}
								</Tooltip.Content>
							</Tooltip>
						))}
					</div>
				</Tooltip.Provider>
				<div className='mt-1 flex justify-between text-xs text-muted-foreground'>
					<span>{columns.at(0)?.label}</span>
					<span>{columns.at(-1)?.label}</span>
				</div>
			</div>
			<details className='mt-3 text-sm'>
				<summary className='w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
					{t('showTable')}
				</summary>
				<table className='mt-2 w-full max-w-sm tabular-nums'>
					<thead className='text-left text-muted-foreground'>
						<tr>
							<th className='py-1 font-medium'>{t('when')}</th>
							<th className='py-1 text-right font-medium'>{t('visitors')}</th>
							<th className='py-1 text-right font-medium'>{t('pageviews')}</th>
						</tr>
					</thead>
					<tbody>
						{columns.map(column => (
							<tr key={column.label} className='border-t'>
								<th className='py-1 text-left font-normal'>{column.label}</th>
								<td className='py-1 text-right'>{column.visitors}</td>
								<td className='py-1 text-right'>{column.pageviews}</td>
							</tr>
						))}
					</tbody>
				</table>
			</details>
		</figure>
	)
}
