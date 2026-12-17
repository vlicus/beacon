'use client'

import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import cn from '@utils/cn'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import { InputGroup } from '@components/ui/input-group'
import Icon from '@components/ui/icon'
import { useRef } from 'react'

const Root = ComboboxPrimitive.Root

function ComboboxValue(context: ComboboxPrimitive.Value.Props) {
	return <ComboboxPrimitive.Value data-slot='combobox-value' {...context} />
}

function ComboboxTrigger(context: ComboboxPrimitive.Trigger.Props) {
	const { className, children, ...props } = context
	return (
		<ComboboxPrimitive.Trigger data-slot='combobox-trigger' className={cn("[&_svg:not([class*='size-'])]:size-4", className)} {...props}>
			{children}
			<Icon icon='lucide:chevron-down' className='pointer-events-none size-4 text-muted-foreground' />
		</ComboboxPrimitive.Trigger>
	)
}

function ComboboxClear(context: ComboboxPrimitive.Clear.Props) {
	const { className, ...props } = context
	return (
		<ComboboxPrimitive.Clear data-slot='combobox-clear' render={<InputGroup.Button variant='ghost' size='icon-xs' />} className={cn(className)} {...props}>
			<Icon icon='lucide:x' className='pointer-events-none' />
		</ComboboxPrimitive.Clear>
	)
}

function ComboboxInput(
	context: ComboboxPrimitive.Input.Props & {
		showTrigger?: boolean
		showClear?: boolean
	}
) {
	const { className, children, disabled = false, showTrigger = true, showClear = false, ...props } = context
	return (
		<InputGroup className={cn('w-auto', className)}>
			<ComboboxPrimitive.Input render={<InputGroup.GroupInput disabled={disabled} />} {...props} />
			<InputGroup.Addon align='inline-end'>
				<Render.If value={showTrigger}>
					<InputGroup.Button
						size='icon-xs'
						variant='ghost'
						render={<ComboboxTrigger />}
						data-slot='input-group-button'
						className='group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent'
						disabled={disabled}
					/>
				</Render.If>
				<Render.If value={showClear}>
					<ComboboxClear disabled={disabled} />
				</Render.If>
			</InputGroup.Addon>
			{children}
		</InputGroup>
	)
}

function ComboboxContent(
	context: ComboboxPrimitive.Popup.Props & Pick<ComboboxPrimitive.Positioner.Props, 'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'>
) {
	const { className, side = 'bottom', sideOffset = 6, align = 'start', alignOffset = 0, anchor, ...props } = context
	return (
		<ComboboxPrimitive.Portal>
			<ComboboxPrimitive.Positioner side={side} sideOffset={sideOffset} align={align} alignOffset={alignOffset} anchor={anchor} className='isolate z-50'>
				<ComboboxPrimitive.Popup
					data-slot='combobox-content'
					data-chips={!!anchor}
					className={cn(
						'group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+(--spacing(7)))] origin-(--transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[chips=true]:min-w-(--anchor-width) data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 *:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none!',
						className
					)}
					{...props}
				/>
			</ComboboxPrimitive.Positioner>
		</ComboboxPrimitive.Portal>
	)
}

function ComboboxList(context: ComboboxPrimitive.List.Props) {
	const { className, ...props } = context
	return (
		<ComboboxPrimitive.List
			data-slot='combobox-list'
			className={cn(
				'no-scrollbar max-h-[min(calc(--spacing(72)-(--spacing(9))),calc(var(--available-height)-(--spacing(9))))] scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxItem(context: ComboboxPrimitive.Item.Props) {
	const { className, children, ...props } = context
	return (
		<ComboboxPrimitive.Item
			data-slot='combobox-item'
			className={cn(
				"relative flex w-full cursor-default items-center gap-2 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
				className
			)}
			{...props}>
			{children}
			<ComboboxPrimitive.ItemIndicator render={<span className='pointer-events-none absolute right-2 flex size-4 items-center justify-center' />}>
				<Icon icon='lucide:check' className='pointer-events-none' />
			</ComboboxPrimitive.ItemIndicator>
		</ComboboxPrimitive.Item>
	)
}

function ComboboxGroup(context: ComboboxPrimitive.Group.Props) {
	const { className, ...props } = context
	return <ComboboxPrimitive.Group data-slot='combobox-group' className={cn(className)} {...props} />
}

function ComboboxLabel(context: ComboboxPrimitive.GroupLabel.Props) {
	const { className, ...props } = context
	return <ComboboxPrimitive.GroupLabel data-slot='combobox-label' className={cn('px-2 py-1.5 text-xs text-muted-foreground', className)} {...props} />
}

function ComboboxCollection(context: ComboboxPrimitive.Collection.Props) {
	return <ComboboxPrimitive.Collection data-slot='combobox-collection' {...context} />
}

function ComboboxEmpty(context: ComboboxPrimitive.Empty.Props) {
	const { className, ...props } = context
	return (
		<ComboboxPrimitive.Empty
			data-slot='combobox-empty'
			className={cn('hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/combobox-content:flex', className)}
			{...props}
		/>
	)
}

function ComboboxSeparator(context: ComboboxPrimitive.Separator.Props) {
	const { className, ...props } = context
	return <ComboboxPrimitive.Separator data-slot='combobox-separator' className={cn('-mx-1 my-1 h-px bg-border', className)} {...props} />
}

function ComboboxChips(context: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> & ComboboxPrimitive.Chips.Props) {
	const { className, ...props } = context
	return (
		<ComboboxPrimitive.Chips
			data-slot='combobox-chips'
			className={cn(
				'flex min-h-8 flex-wrap items-center gap-1 rounded-lg border border-input bg-transparent bg-clip-padding px-2.5 py-1 text-sm transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 has-data-[slot=combobox-chip]:px-1 dark:bg-input/30 dark:has-aria-invalid:border-destructive/50 dark:has-aria-invalid:ring-destructive/40',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxChip(
	context: ComboboxPrimitive.Chip.Props & {
		showRemove?: boolean
		/** The remove button shows only an icon: this is its accessible name ("Remove React"). */
		removeLabel?: string
	}
) {
	const { className, children, showRemove = true, removeLabel, ...props } = context
	return (
		<ComboboxPrimitive.Chip
			data-slot='combobox-chip'
			className={cn(
				'flex h-[calc(--spacing(5.25))] w-fit items-center justify-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium whitespace-nowrap text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0',
				className
			)}
			{...props}>
			{children}
			<Render.If value={showRemove}>
				<ComboboxPrimitive.ChipRemove
					render={<Button variant='ghost' size='icon-xs' />}
					className='-ml-1 opacity-50 hover:opacity-100'
					data-slot='combobox-chip-remove'
					aria-label={removeLabel}>
					<Icon icon='lucide:x' className='pointer-events-none' />
				</ComboboxPrimitive.ChipRemove>
			</Render.If>
		</ComboboxPrimitive.Chip>
	)
}

function ComboboxChipsInput(context: ComboboxPrimitive.Input.Props) {
	const { className, ...props } = context
	return <ComboboxPrimitive.Input data-slot='combobox-chip-input' className={cn('min-w-16 flex-1 outline-none', className)} {...props} />
}

export function useComboboxAnchor() {
	return useRef<HTMLDivElement | null>(null)
}

export const Combobox = Object.assign(Root, {
	Input: ComboboxInput,
	Content: ComboboxContent,
	List: ComboboxList,
	Value: ComboboxValue,
	Item: ComboboxItem,
	Group: ComboboxGroup,
	Label: ComboboxLabel,
	Collection: ComboboxCollection,
	Empty: ComboboxEmpty,
	Separator: ComboboxSeparator,
	Chips: ComboboxChips,
	Chip: ComboboxChip,
	ChipsInput: ComboboxChipsInput,
	Trigger: ComboboxTrigger,
	Clear: ComboboxClear
})
