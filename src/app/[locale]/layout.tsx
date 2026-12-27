import type { Metadata } from 'next'
import { Funnel_Display, Funnel_Sans, Saira_Stencil } from 'next/font/google'
import { notFound } from 'next/navigation'
import * as rootParams from 'next/root-params'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { SiteHeader } from '@components/layout/site-header'
import { SiteAnalytics } from '@components/site-analytics'
import { ThemeProvider } from '@components/theme-provider'
import { Toaster } from '@components/toaster'
import { routing } from '@i18n/routing'
import { SITE_URL } from '@lib/site'
import cn from '@utils/cn'
import '../globals.css'

// `--font-sans` is the variable globals.css (shadcn theme) reads for the text font.
const funnelSans = Funnel_Sans({ variable: '--font-sans', subsets: ['latin'] })
const funnelDisplay = Funnel_Display({ variable: '--font-display', subsets: ['latin'] })
// Only the wordmark uses it: stencil letters, like the ones painted on lighthouses.
// next/font has no metrics for it to size a fallback ("Failed to find font override values"): plain sans-serif until it loads.
const sairaStencil = Saira_Stencil({ variable: '--font-wordmark', subsets: ['latin'], weight: '700', adjustFontFallback: false, fallback: ['sans-serif'] })

export function generateStaticParams() {
	return routing.locales.map(locale => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Metadata')
	return {
		metadataBase: new URL(SITE_URL),
		title: t('title'),
		description: t('description'),
		// No title or description: og:title and og:description follow each page's own. Each page sets its canonical.
		openGraph: { type: 'website', siteName: 'Beacon', images: [{ url: '/og.png', width: 1200, height: 630, alt: t('ogImageAlt') }] },
		twitter: { card: 'summary_large_image' },
		// Google Search Console's proof that the site is ours. It checks again from time to time: keep it.
		verification: { google: '3xFjDYkEP91ll0EmugBz9o-wtlgzQdIP0Z2L8lomaY0' }
	}
}

export default async function LocaleLayout(context: LayoutProps<'/[locale]'>) {
	const { children } = context
	const locale = await rootParams.locale()
	if (!hasLocale(routing.locales, locale)) notFound()

	return (
		// next-themes sets data-theme and color-scheme before the first paint; suppressHydrationWarning lets React keep them.
		<html lang={locale} className={cn(funnelSans.variable, funnelDisplay.variable, sairaStencil.variable, 'h-full antialiased')} suppressHydrationWarning>
			{/* Extensions such as ColorZilla (cz-shortcut-listen) add attributes to body before hydration. */}
			<body className='flex min-h-full flex-col' suppressHydrationWarning>
				{/* The saved choice (localStorage "theme"), else the system's. Its default attribute is data-theme, which globals.css reads. */}
				<ThemeProvider disableTransitionOnChange>
					<NextIntlClientProvider>
						<SiteHeader />
						{children}
						<Toaster />
					</NextIntlClientProvider>
				</ThemeProvider>
				<SiteAnalytics />
			</body>
		</html>
	)
}
