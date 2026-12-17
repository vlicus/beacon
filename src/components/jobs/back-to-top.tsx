'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import cn from '@utils/cn'

type Props = {
	/** The filters: the button shows while they are off screen, and they take the focus after the jump, so they need tabIndex={-1}. */
	target: RefObject<HTMLElement | null>
}

/** A round button in the corner that takes the reader from anywhere in the list back to the filters. */
export function BackToTop(context: Props) {
	const { target } = context
	const t = useTranslations('Jobs')
	const button = useRef<HTMLButtonElement>(null)
	const [visible, setVisible] = useState(false)

	useEffect(() => {
		const filters = target.current
		if (!filters) return
		const observer = new IntersectionObserver(entries => {
			// One call can carry several entries (out, then back in): the last one is the current state.
			const onScreen = entries[entries.length - 1].isIntersecting
			// Hiding the button while it has focus (the Home key, say) would drop the focus to <body>: hand it to the filters first.
			if (onScreen && document.activeElement === button.current) filters.focus({ preventScroll: true })
			setVisible(!onScreen)
		})
		observer.observe(filters)
		return () => observer.disconnect()
	}, [target])

	function scrollToTop() {
		let behavior: ScrollBehavior = 'smooth'
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'instant'
		window.scrollTo({ top: 0, behavior })
		// The next Tab goes on from the filters, not from the end of the list. Not the search box: on a phone it would open the keyboard.
		target.current?.focus({ preventScroll: true })
	}

	return (
		<Button
			ref={button}
			variant='outline'
			aria-label={t('backToTop')}
			onClick={scrollToTop}
			// Always rendered, so it can fade; `invisible` also takes it out of the tab order and the accessibility tree.
			// Opaque in both themes, since the list scrolls under it: the outline variant's dark background is see-through.
			className={cn(
				'fixed right-4 bottom-4 z-40 size-11 rounded-full border-input bg-background text-primary shadow-md transition-[opacity,translate,visibility,background-color] hover:bg-muted hover:text-primary motion-reduce:transition-none sm:right-6 sm:bottom-6 dark:bg-background dark:hover:bg-muted',
				{ 'invisible translate-y-2 opacity-0': !visible }
			)}>
			<Icon icon='lucide:arrow-up' aria-hidden className='size-5' />
		</Button>
	)
}
