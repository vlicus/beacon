import { BeaconLogo } from '@components/layout/beacon-logo'
import { LocaleSwitcher } from '@components/layout/locale-switcher'
import { LogoLink } from '@components/layout/logo-link'
import { SiteNav } from '@components/layout/site-nav'
import { ThemeToggle } from '@components/layout/theme-toggle'

export function SiteHeader() {
	return (
		// The sea line replaces the border; overflow-hidden and isolate keep the beam inside the header and behind its text.
		<header className='sea-line relative isolate overflow-hidden'>
			<div className='mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4'>
				<LogoLink>
					{/* Phones get a smaller logo and tighter controls (gap-2) so the row fits at 320 px. */}
					<BeaconLogo beam className='h-8 w-auto gap-2.5 sm:h-10 sm:gap-3' />
				</LogoLink>
				<div className='flex items-center gap-2 sm:gap-4'>
					<SiteNav />
					<LocaleSwitcher />
					<ThemeToggle />
				</div>
			</div>
		</header>
	)
}
