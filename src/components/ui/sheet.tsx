'use client'

import { Dialog as SheetPrimitive } from '@base-ui/react/dialog'
import cn from '@utils/cn'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'

import type { ComponentProps } from 'react'

function Root(context: SheetPrimitive.Root.Props) {
	return <SheetPrimitive.Root data-slot='sheet' {...context} />
}

function SheetTrigger(context: SheetPrimitive.Trigger.Props) {
	return <SheetPrimitive.Trigger data-slot='sheet-trigger' {...context} />
}

function SheetClose(context: SheetPrimitive.Close.Props) {
	return <SheetPrimitive.Close data-slot='sheet-close' {...context} />
}

function SheetPortal(context: SheetPrimitive.Portal.Props) {
	return <SheetPrimitive.Portal data-slot='sheet-portal' {...context} />
}

function SheetOverlay(context: SheetPrimitive.Backdrop.Props) {
	const { className, ...props } = context
	return (
		<SheetPrimitive.Backdrop
			data-slot='sheet-overlay'
			className={cn(
				'fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs',
				className
			)}
			{...props}
		/>
	)
}

function SheetContent(
	context: SheetPrimitive.Popup.Props & {
		side?: 'top' | 'right' | 'bottom' | 'left'
		showCloseButton?: boolean
		/** The close button's accessible name, in the page's language. */
		closeLabel?: string
	}
) {
	const { className, children, side = 'right', showCloseButton = true, closeLabel = 'Close', ...props } = context
	return (
		<SheetPortal>
			<SheetOverlay />
			<SheetPrimitive.Popup
				data-slot='sheet-content'
				data-side={side}
				className={cn(
					'fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition duration-200 ease-in-out data-ending-style:opacity-0 data-starting-style:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:translate-y-10 data-[side=bottom]:data-starting-style:translate-y-10 data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-ending-style:-translate-x-10 data-[side=left]:data-starting-style:-translate-x-10 data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-10 data-[side=right]:data-starting-style:translate-x-10 data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-ending-style:-translate-y-10 data-[side=top]:data-starting-style:-translate-y-10 data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm',
					className
				)}
				{...props}>
				{/* First in the DOM so the tab order matches its place at the top; `after:` widens the 28 px button to a 46 px target (it insets from inside the 1 px border). */}
				<Render.If value={showCloseButton}>
					<SheetPrimitive.Close
						data-slot='sheet-close'
						render={<Button variant='ghost' className='absolute top-3 right-3 after:absolute after:-inset-2.5' size='icon-sm' />}>
						<Icon icon='lucide:x' />
						<span className='sr-only'>{closeLabel}</span>
					</SheetPrimitive.Close>
				</Render.If>
				{children}
			</SheetPrimitive.Popup>
		</SheetPortal>
	)
}

function SheetHeader(context: ComponentProps<'div'>) {
	const { className, ...props } = context
	return <div data-slot='sheet-header' className={cn('flex flex-col gap-0.5 p-4', className)} {...props} />
}

function SheetFooter(context: ComponentProps<'div'>) {
	const { className, ...props } = context
	return <div data-slot='sheet-footer' className={cn('mt-auto flex flex-col gap-2 p-4', className)} {...props} />
}

function SheetTitle(context: SheetPrimitive.Title.Props) {
	const { className, ...props } = context
	return <SheetPrimitive.Title data-slot='sheet-title' className={cn('font-heading text-base font-medium text-foreground', className)} {...props} />
}

function SheetDescription(context: SheetPrimitive.Description.Props) {
	const { className, ...props } = context
	return <SheetPrimitive.Description data-slot='sheet-description' className={cn('text-sm text-muted-foreground', className)} {...props} />
}

export const Sheet = Object.assign(Root, {
	Trigger: SheetTrigger,
	Close: SheetClose,
	Content: SheetContent,
	Header: SheetHeader,
	Footer: SheetFooter,
	Title: SheetTitle,
	Description: SheetDescription
})
