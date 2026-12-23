'use client'

import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip'
import cn from '@utils/cn'

function Root(context: TooltipPrimitive.Root.Props) {
	return <TooltipPrimitive.Root data-slot='tooltip' {...context} />
}

/** Around several tooltips: once one shows, the ones beside it show at once. */
function TooltipProvider(context: TooltipPrimitive.Provider.Props) {
	const { delay = 300, ...props } = context
	return <TooltipPrimitive.Provider data-slot='tooltip-provider' delay={delay} {...props} />
}

function TooltipTrigger(context: TooltipPrimitive.Trigger.Props) {
	return <TooltipPrimitive.Trigger data-slot='tooltip-trigger' {...context} />
}

/** Screen readers don't read it, and touch screens don't show it: its text must only add to what the trigger says. */
function TooltipContent(context: TooltipPrimitive.Popup.Props & Pick<TooltipPrimitive.Positioner.Props, 'align' | 'side' | 'sideOffset'>) {
	const { className, children, side = 'top', sideOffset = 8, align = 'center', ...props } = context
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Positioner side={side} sideOffset={sideOffset} align={align} className='isolate z-50'>
				<TooltipPrimitive.Popup
					data-slot='tooltip-content'
					className={cn(
						'w-fit max-w-xs origin-(--transform-origin) rounded-md bg-foreground px-3 py-1.5 text-xs text-balance text-background duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none!',
						className
					)}
					{...props}>
					{children}
					<TooltipPrimitive.Arrow className='size-2.5 rotate-45 rounded-[2px] bg-foreground data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1' />
				</TooltipPrimitive.Popup>
			</TooltipPrimitive.Positioner>
		</TooltipPrimitive.Portal>
	)
}

export const Tooltip = Object.assign(Root, {
	Provider: TooltipProvider,
	Trigger: TooltipTrigger,
	Content: TooltipContent
})
