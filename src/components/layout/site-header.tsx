import { getTranslations } from 'next-intl/server'
import { BeaconLogo } from '@components/layout/beacon-logo'
import { LocaleSwitcher } from '@components/layout/locale-switcher'
import { SiteNav } from '@components/layout/site-nav'
import { ThemeToggle } from '@components/layout/theme-toggle'
import { Link } from '@i18n/navigation'

export async function SiteHeader() {
	const t = await getTranslations('Header')

	return (
		// The sea line replaces the border; overflow-hidden and isolate keep the beam inside the header and behind its text.
		<header className='sea-line relative isolate overflow-hidden'>
			<div className='mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4'>
				<Link href='/' aria-label={t('home')} className='rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
					{/* Phones get a smaller logo and tighter links (gap-1, px-1.5) so the row fits at 320 px. */}
					<BeaconLogo beam className='h-8 w-auto gap-2.5 sm:h-10 sm:gap-3' />
				</Link>
				<div className='flex items-center gap-1 sm:gap-4'>
					<SiteNav />
					<LocaleSwitcher />
					<ThemeToggle />
				</div>
			</div>
		</header>
	)
}
