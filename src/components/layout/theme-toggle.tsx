'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import { MoonIcon, SunIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import { applyTheme } from '@lib/theme'

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange)
	observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
	return () => observer.disconnect()
}

const isDark = () => document.documentElement.dataset.theme === 'dark'

/** A toggle for the dark theme. The first visit follows the system; a click saves the choice. */
export function ThemeToggle() {
	const t = useTranslations('Header')
	// The prerendered HTML can't know the theme: it says "not pressed" and the browser corrects it.
	const dark = useSyncExternalStore(subscribe, isDark, () => false)

	// React's dev remount resets <html>'s attributes, dropping the inline script's data-theme.
	useLayoutEffect(() => {
		if (!document.documentElement.dataset.theme) applyTheme()
	}, [])

	function toggle() {
		let next = 'dark'
		if (dark) next = 'light'
		localStorage.setItem('theme', next)
		document.documentElement.dataset.theme = next
	}

	// The icons switch through CSS, so the server and the browser render the same markup.
	// `after:` widens the 28 px target to 38×42, mostly rightwards: on phones the "ES" link is only 4 px to the left.
	return (
		<Button
			variant='ghost'
			size='icon-sm'
			aria-label={t('darkTheme')}
			aria-pressed={dark}
			onClick={toggle}
			className='relative text-muted-foreground after:absolute after:-inset-y-2 after:-right-2 after:-left-1 hover:text-foreground'>
			<MoonIcon aria-hidden className='dark:hidden' />
			<SunIcon aria-hidden className='hidden dark:block' />
		</Button>
	)
}
