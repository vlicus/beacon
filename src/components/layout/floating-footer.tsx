'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { SiteFooter } from '@components/layout/site-footer'
import cn from '@utils/cn'

type Props = {
	/** The filters: the bar shows while they are on screen, and hands them the focus when it hides, so they need tabIndex={-1}. */
	target: RefObject<HTMLElement | null>
}

/**
 * The home page's footer, as a bar at the bottom of the screen while the filters are on it. The list loads
 * without end, so a footer after it would never be reached. BackToTop shows when the filters leave, so the two never meet.
 */
export function FloatingFooter(context: Props) {
	const { target } = context
	const bar = useRef<HTMLElement>(null)
	// The page opens on the filters, so the server renders the bar visible.
	const [visible, setVisible] = useState(true)

	useEffect(() => {
		const filters = target.current
		if (!filters) return
		const observer = new IntersectionObserver(entries => {
			// One call can carry several entries (out, then back in): the last one is the current state.
			const onScreen = entries[entries.length - 1].isIntersecting
			// Hiding the bar while one of its links has focus would drop the focus to <body>: hand it to the filters first.
			if (!onScreen && bar.current?.contains(document.activeElement)) filters.focus({ preventScroll: true })
			setVisible(onScreen)
		})
		observer.observe(filters)
		return () => observer.disconnect()
	}, [target])

	return (
		<SiteFooter
			ref={bar}
			// Always rendered, so it can slide; `invisible` also takes it out of the tab order and the accessibility tree.
			// Opaque in both themes, since the list scrolls under it. Below the dialogs and the Sheet (z-50) and BackToTop (z-40).
			className={cn(
				'fixed inset-x-0 bottom-0 z-30 bg-background py-2 transition-[opacity,translate,visibility] motion-reduce:transition-none dark:bg-background',
				{ 'invisible translate-y-full opacity-0': !visible }
			)}
		/>
	)
}
