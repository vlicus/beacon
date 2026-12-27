'use client'

import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { showToast } from '@lib/toasts'

const LASTS_MS = 60_000

/** Percentages of the screen for the boat, and pixels for the light. */
export type Scene = { boat: { left: number; top: number }; light: { x: number; y: number } }

type Props = { scene: Scene | null; onClose: () => void }

/**
 * The page in the dark, lit only around the pointer, with a lost boat to find. A dialog, so nothing under it can be
 * pressed by mistake, Escape ends it and the focus goes back to the logo.
 */
export function Blackout(context: Props) {
	const { scene, onClose } = context
	return (
		<DialogPrimitive.Root open={scene !== null} onOpenChange={onClose}>
			<DialogPrimitive.Portal>
				<Night scene={scene} onClose={onClose} />
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	)
}

function Night(context: Props) {
	const { scene, onClose } = context
	const t = useTranslations('Blackout')
	const popup = useRef<HTMLDivElement>(null)
	const boat = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		// Nobody stays in the dark: it ends on its own, and when the browser goes back to another page.
		const timer = setTimeout(onClose, LASTS_MS)
		window.addEventListener('popstate', onClose)
		return () => {
			clearTimeout(timer)
			window.removeEventListener('popstate', onClose)
		}
	}, [onClose])

	// Straight to the style, not through state: a render for each move of the pointer would be too many.
	function moveLight(event: PointerEvent<HTMLDivElement>) {
		event.currentTarget.style.setProperty('--light-x', `${event.clientX}px`)
		event.currentTarget.style.setProperty('--light-y', `${event.clientY}px`)
	}

	function rescue() {
		onClose()
		showToast({ title: t('rescued') })
	}

	// A finger that finds the boat is already on it: lifting it there is enough. A tap on the boat is a click, below.
	function endDrag(event: PointerEvent<HTMLDivElement>) {
		if (!boat.current || boat.current.contains(event.target as Node)) return
		const { left, right, top, bottom } = boat.current.getBoundingClientRect()
		if (event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom) rescue()
	}

	return (
		<DialogPrimitive.Popup
			ref={popup}
			data-slot='blackout'
			// The popup and not the boat: another press of Enter on the logo would find it at once.
			initialFocus={popup}
			onPointerMove={moveLight}
			onPointerDown={moveLight}
			onPointerUp={endDrag}
			style={{ '--light-x': `${scene?.light.x}px`, '--light-y': `${scene?.light.y}px` } as CSSProperties}
			className='fixed inset-0 z-50 touch-none outline-none select-none duration-500 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none!'>
			<DialogPrimitive.Title className='sr-only'>{t('title')}</DialogPrimitive.Title>
			<button
				ref={boat}
				type='button'
				aria-label={t('rescue')}
				onClick={rescue}
				style={{ left: `${scene?.boat.left}%`, top: `${scene?.boat.top}%` }}
				className='absolute flex size-12 cursor-pointer items-center justify-center rounded-full bg-background text-primary outline-none'>
				<Icon icon='lucide:sailboat' aria-hidden className='size-7' />
			</button>
			{/* Over the boat, so only the light shows it, but not over the pointer. */}
			<div aria-hidden className='blackout-night pointer-events-none absolute inset-0' />
			<div className='absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-slate-300'>
				<DialogPrimitive.Description className='text-sm text-balance'>{t('help')}</DialogPrimitive.Description>
				<DialogPrimitive.Close render={<Button variant='ghost' className='text-slate-300 hover:bg-white/10 hover:text-white dark:hover:bg-white/10' />}>
					{t('exit')}
				</DialogPrimitive.Close>
			</div>
		</DialogPrimitive.Popup>
	)
}
