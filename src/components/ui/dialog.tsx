'use client'

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import cn from '@utils/cn'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'

import type { ComponentProps } from 'react'

function Root(context: DialogPrimitive.Root.Props) {
	return <DialogPrimitive.Root data-slot='dialog' {...context} />
}

function DialogTrigger(context: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot='dialog-trigger' {...context} />
}

function DialogPortal(context: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot='dialog-portal' {...context} />
}

function DialogClose(context: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot='dialog-close' {...context} />
}

function DialogOverlay(context: DialogPrimitive.Backdrop.Props) {
	const { className, ...props } = context
	return (
		<DialogPrimitive.Backdrop
			data-slot='dialog-overlay'
			className={cn(
				'fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none!',
				className
			)}
			{...props}
		/>
	)
}

function DialogContent(
	context: DialogPrimitive.Popup.Props & {
		showCloseButton?: boolean
		/** The close button shows only an icon: pass its translated name, as SheetContent does. */
		closeLabel?: string
	}
) {
	const { className, children, showCloseButton = true, closeLabel = 'Close', ...props } = context
	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Popup
				data-slot='dialog-content'
				className={cn(
					'fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none!',
					className
				)}
				{...props}>
				{/* First in the DOM so the tab order matches its place at the top; `after:` widens the 28 px button to a 46 px target (it insets from inside the 1 px border). */}
				<Render.If value={showCloseButton}>
					<DialogPrimitive.Close
						data-slot='dialog-close'
						render={<Button variant='ghost' className='absolute top-2 right-2 after:absolute after:-inset-2.5' size='icon-sm' />}>
						<Icon icon='lucide:x' aria-hidden />
						<span className='sr-only'>{closeLabel}</span>
					</DialogPrimitive.Close>
				</Render.If>
				{children}
			</DialogPrimitive.Popup>
		</DialogPortal>
	)
}

function DialogHeader(context: ComponentProps<'div'>) {
	const { className, ...props } = context
	return <div data-slot='dialog-header' className={cn('flex flex-col gap-2', className)} {...props} />
}

function DialogFooter(
	context: React.ComponentProps<'div'> & {
		showCloseButton?: boolean
	}
) {
	const { className, showCloseButton = false, children, ...props } = context
	return (
		<div
			data-slot='dialog-footer'
			className={cn('-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end', className)}
			{...props}>
			{children}
			<Render.If value={showCloseButton}>
				<DialogPrimitive.Close render={<Button variant='outline' />}>Close</DialogPrimitive.Close>
			</Render.If>
		</div>
	)
}

function DialogTitle(context: DialogPrimitive.Title.Props) {
	const { className, ...props } = context
	return <DialogPrimitive.Title data-slot='dialog-title' className={cn('font-heading text-base leading-none font-medium', className)} {...props} />
}

function DialogDescription(context: DialogPrimitive.Description.Props) {
	const { className, ...props } = context
	return (
		<DialogPrimitive.Description
			data-slot='dialog-description'
			className={cn('text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground', className)}
			{...props}
		/>
	)
}

export const Dialog = Object.assign(Root, {
	Trigger: DialogTrigger,
	Portal: DialogPortal,
	Close: DialogClose,
	Overlay: DialogOverlay,
	Content: DialogContent,
	Header: DialogHeader,
	Footer: DialogFooter,
	Title: DialogTitle,
	Description: DialogDescription
})
