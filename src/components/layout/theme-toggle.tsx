'use client'

import { useSyncExternalStore } from 'react'
import type { MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange)
	observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
	return () => observer.disconnect()
}

const isDark = () => document.documentElement.dataset.theme === 'dark'

/** A toggle for the dark theme. The first visit follows the system; a click saves the choice. */
export function ThemeToggle() {
	const t = useTranslations('Header')
	const { setTheme } = useTheme()
	// Read from <html data-theme>, not useTheme(): the prerendered HTML can't know the theme, so it says
	// "not pressed" and the browser corrects it after hydration, without a mismatch.
	const dark = useSyncExternalStore(subscribe, isDark, () => false)

	function toggle(event: MouseEvent<HTMLButtonElement>) {
		let next = 'dark'
		if (dark) next = 'light'
		if (!document.startViewTransition) {
			setTheme(next)
			return
		}
		// The new theme sweeps in from under the header logo's lamp, the middle of the icon (globals.css).
		const lamp = event.currentTarget.closest('header')?.querySelector('.beacon-beam')?.getBoundingClientRect()
		if (lamp) document.documentElement.style.setProperty('--lamp-x', `${lamp.left + lamp.width / 2}px`)
		// The browser captures the new state when the callback returns: flushSync puts the theme on <html> by then.
		document.startViewTransition(() => flushSync(() => setTheme(next)))
	}

	// The icons switch through CSS, so the server and the browser render the same markup.
	// `after:` widens the 26 px target to 38×42, mostly rightwards: on phones the language select is only 8 px to the left.
	// .gradient-edge and .theme-ring (globals.css) draw the ring, like the AI pill's but grey.
	return (
		<Button
			variant='ghost'
			size='icon-sm'
			aria-label={t('darkTheme')}
			aria-pressed={dark}
			onClick={toggle}
			className='gradient-edge theme-ring relative size-6.5 rounded-full text-foreground after:absolute after:-inset-y-2 after:-right-2 after:-left-1'>
			<Icon icon='lucide:moon' aria-hidden className='dark:hidden' />
			<Icon icon='lucide:sun' aria-hidden className='hidden dark:block' />
		</Button>
	)
}
