'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { Combobox, useComboboxAnchor } from '@components/ui/combobox'
import { Label } from '@components/ui/label'
import { usePickOnClose } from '@hooks/use-pick-on-close'
import { TECH_IDS, TECHNOLOGIES, type TechId } from '@lib/technologies'

const techLabel = (tech: TechId) => TECHNOLOGIES[tech].label

/** Chips shown in the box; the rest are counted, and stay ticked in the list. Two long names, the count and the input fit one line from 390 px. */
const MAX_CHIPS = 2

type Props = {
	value: TechId[]
	onChange(ids: TechId[]): void
}

/** The technologies the ingest detects, as removable chips. Typing filters the list by name. */
export function TechFilter(context: Props) {
	const { value, onChange } = context
	const t = useTranslations('Jobs')
	const id = useId()
	const anchor = useComboboxAnchor()
	const pick = usePickOnClose(value, onChange)

	// With chips in the box the input is narrow, and a placeholder there would be cut off.
	let placeholder: string | undefined
	if (pick.value.length === 0) placeholder = t('techPlaceholder')

	return (
		<div className='grid min-w-64 flex-1 gap-1.5'>
			<Label htmlFor={id}>{t('techLabel')}</Label>
			<Combobox multiple items={TECH_IDS} itemToStringLabel={techLabel} {...pick}>
				{/* The clear button keeps a column of its own, so chips that wrap never push it onto a line alone. */}
				<Combobox.Chips ref={anchor} className='flex-nowrap'>
					<div className='flex min-w-0 flex-1 flex-wrap items-center gap-1'>
						<Combobox.Value>
							{(selected: TechId[]) => (
								<>
									{selected.slice(0, MAX_CHIPS).map(tech => (
										<Combobox.Chip key={tech} removeLabel={t('removeTech', { tech: techLabel(tech) })}>
											{techLabel(tech)}
										</Combobox.Chip>
									))}
									<Render.If value={selected.length > MAX_CHIPS}>
										<span className='flex h-[calc(--spacing(5.25))] items-center rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap'>
											{t('moreTechs', { count: selected.length - MAX_CHIPS })}
										</span>
									</Render.If>
									<Combobox.ChipsInput id={id} placeholder={placeholder} />
								</>
							)}
						</Combobox.Value>
					</div>
					<Combobox.Clear aria-label={t('clearTechs')} />
				</Combobox.Chips>
				<Combobox.Content anchor={anchor}>
					<Combobox.Empty>{t('techEmpty')}</Combobox.Empty>
					<Combobox.List>
						{(tech: TechId) => (
							<Combobox.Item key={tech} value={tech}>
								{techLabel(tech)}
							</Combobox.Item>
						)}
					</Combobox.List>
				</Combobox.Content>
			</Combobox>
		</div>
	)
}
