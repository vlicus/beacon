'use client'

import { useCallback, useRef, useState, type MouseEvent, type PropsWithChildren } from 'react'
import { useTranslations } from 'next-intl'
import { Blackout, type Scene } from '@components/layout/blackout'
import { Link } from '@i18n/navigation'
import { hideBoat, isSecretKnock } from '@lib/blackout'

/** The logo, which goes to the home page. Five quick taps on it start the hidden game. */
export function LogoLink(context: PropsWithChildren) {
	const { children } = context
	const t = useTranslations('Header')
	const taps = useRef<number[]>([])
	const [scene, setScene] = useState<Scene | null>(null)
	const close = useCallback(() => setScene(null), [])

	function countTap(event: MouseEvent<HTMLAnchorElement>) {
		if (!isSecretKnock(taps.current, event.timeStamp)) return
		event.preventDefault()
		// The light starts at the logo's lamp, near its left edge.
		const { left, top, height } = event.currentTarget.getBoundingClientRect()
		setScene({ boat: hideBoat(), light: { x: left + height / 2, y: top + height / 3 } })
	}

	return (
		<>
			<Link
				href='/'
				aria-label={t('home')}
				onClick={countTap}
				className='touch-manipulation rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
				{children}
			</Link>
			<Blackout scene={scene} onClose={close} />
		</>
	)
}
