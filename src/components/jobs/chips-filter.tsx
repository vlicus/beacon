'use client'

import { useId } from 'react'
import Render from '@components/render'
import { Combobox, useComboboxAnchor } from '@components/ui/combobox'
import { Label } from '@components/ui/label'
import { usePickOnClose } from '@hooks/use-pick-on-close'

/** Chips shown in the box; the rest are counted, and stay ticked in the list. Two long names, the count and the input fit one line from 390 px. */
const MAX_CHIPS = 2

type Props<Item extends string> = {
	items: readonly Item[]
	itemLabel(item: Item): string
	/** Whether an item matches what the reader typed. Without it, Base UI's default: its label contains the text. */
	filter?(item: Item, query: string): boolean
	value: Item[]
	onChange(items: Item[]): void
	texts: {
		label: string
		placeholder: string
		empty: string
		clear: string
		remove(label: string): string
		more(count: number): string
	}
	/** The id of a note about the filter, read with the input. */
	describedBy?: string
	disabled?: boolean
}

/** A list filter with its picks as removable chips: technologies, provinces. Typing filters the list. */
export function ChipsFilter<Item extends string>(context: Props<Item>) {
	const { items, itemLabel, filter, value, onChange, texts, describedBy, disabled = false } = context
	const id = useId()
	const anchor = useComboboxAnchor()
	const pick = usePickOnClose(value, onChange)

	function onOpenChange(open: boolean) {
		pick.onOpenChange(open)
		if (!open) return
		// The list always opens below the box, so make room for it. On a touch screen the keyboard takes the bottom half: go to the top.
		let block: ScrollLogicalPosition = 'nearest'
		if (matchMedia('(pointer: coarse)').matches) block = 'start'
		anchor.current?.scrollIntoView({ block })
	}

	// With chips in the box the input is narrow, and a placeholder there would be cut off.
	let placeholder: string | undefined
	if (pick.value.length === 0) placeholder = texts.placeholder

	return (
		// 20rem to start from: two of these with the three selects make two even rows of three from 820 px. Below 20rem it shrinks.
		<div className='grid grow basis-80 gap-1.5'>
			<Label htmlFor={id}>{texts.label}</Label>
			<Combobox multiple items={items} itemToStringLabel={itemLabel} filter={filter} disabled={disabled} {...pick} onOpenChange={onOpenChange}>
				{/* The clear button keeps a column of its own, so chips that wrap never push it onto a line alone. */}
				<Combobox.Chips ref={anchor} className='scroll-mt-10 scroll-mb-76 flex-nowrap'>
					<div className='flex min-w-0 flex-1 flex-wrap items-center gap-1'>
						<Combobox.Value>
							{(selected: Item[]) => (
								<>
									{selected.slice(0, MAX_CHIPS).map(item => (
										<Combobox.Chip key={item} removeLabel={texts.remove(itemLabel(item))}>
											{itemLabel(item)}
										</Combobox.Chip>
									))}
									<Render.If value={selected.length > MAX_CHIPS}>
										<span className='flex h-[calc(--spacing(5.25))] items-center rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap'>
											{texts.more(selected.length - MAX_CHIPS)}
										</span>
									</Render.If>
									<Combobox.ChipsInput id={id} placeholder={placeholder} aria-describedby={describedBy} />
								</>
							)}
						</Combobox.Value>
					</div>
					<Combobox.Clear aria-label={texts.clear} />
				</Combobox.Chips>
				<Combobox.Content anchor={anchor} collisionAvoidance={{ side: 'none' }}>
					<Combobox.Empty>{texts.empty}</Combobox.Empty>
					<Combobox.List>
						{(item: Item) => (
							<Combobox.Item key={item} value={item}>
								{itemLabel(item)}
							</Combobox.Item>
						)}
					</Combobox.List>
				</Combobox.Content>
			</Combobox>
		</div>
	)
}
