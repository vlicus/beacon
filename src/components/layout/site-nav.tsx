'use client'

import { useTranslations } from 'next-intl'
import Icon from '@components/ui/icon'
import { Link, usePathname } from '@i18n/navigation'

/** The site's page links. On phones the link shows a short label; its accessible name stays the full one. */
export function SiteNav() {
	const t = useTranslations('Header')
	const pathname = usePathname()

	let current: 'page' | undefined
	if (pathname === '/ai') current = 'page'

	return (
		<nav aria-label={t('mainNav')} className='text-sm max-sm:mr-1'>
			{/* .gradient-edge and .ai-pill (globals.css) draw the gradient border and the hover and current-page tint. */}
			<Link
				href='/ai'
				data-tour='AI'
				aria-current={current}
				className='gradient-edge ai-pill flex items-center gap-1 rounded-full whitespace-nowrap h-6.5 px-2 font-medium sm:px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
				<Icon icon='lucide:sparkles' aria-hidden className='size-3.5 text-primary' />
				{/* Below 360 px the row only fits the icon; the full name stays for screen readers. */}
				<span aria-hidden className='sm:hidden max-[360px]:hidden'>
					{t('aiShort')}
				</span>
				<span className='max-sm:sr-only'>{t('ai')}</span>
			</Link>
		</nav>
	)
}
