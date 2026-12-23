'use client'

import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import cn from '@utils/cn'

function Root(context: PopoverPrimitive.Root.Props) {
	return <PopoverPrimitive.Root data-slot='popover' {...context} />
}

function PopoverTrigger(context: PopoverPrimitive.Trigger.Props) {
	return <PopoverPrimitive.Trigger data-slot='popover-trigger' {...context} />
}

function PopoverContent(context: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, 'align' | 'anchor' | 'collisionPadding' | 'side' | 'sideOffset'>) {
	const { className, side = 'bottom', sideOffset = 6, align = 'center', anchor, collisionPadding, ...props } = context
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Positioner side={side} sideOffset={sideOffset} align={align} anchor={anchor} collisionPadding={collisionPadding} className='isolate z-50'>
				<PopoverPrimitive.Popup
					data-slot='popover-content'
					className={cn(
						'grid w-72 max-w-(--available-width) origin-(--transform-origin) gap-1 rounded-lg bg-popover p-3 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none!',
						className
					)}
					{...props}
				/>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	)
}

function PopoverTitle(context: PopoverPrimitive.Title.Props) {
	const { className, ...props } = context
	return <PopoverPrimitive.Title data-slot='popover-title' className={cn('font-medium', className)} {...props} />
}

function PopoverDescription(context: PopoverPrimitive.Description.Props) {
	const { className, ...props } = context
	return <PopoverPrimitive.Description data-slot='popover-description' className={cn('text-muted-foreground', className)} {...props} />
}

export const Popover = Object.assign(Root, {
	Trigger: PopoverTrigger,
	Content: PopoverContent,
	Title: PopoverTitle,
	Description: PopoverDescription
})
