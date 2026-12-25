import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getLocale, getTranslations } from 'next-intl/server'
import { JobListSkeleton } from '@components/jobs/job-list'
import { SiteFooter } from '@components/layout/site-footer'
import { TrackingTabs } from '@components/tracking/board-tabs'
import { LocalBackup } from '@components/tracking/local-backup'
import { TrackingBoard } from '@components/tracking/tracking-board'
import { getPathname } from '@i18n/navigation'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Tracking')
	// Out of the search engines, and of the sitemap: each reader sees their own.
	return { title: t('metaTitle'), description: t('metaDescription'), alternates: { canonical: getPathname({ href: '/tracking', locale: await getLocale() }) }, robots: { index: false } }
}

/** The jobs the reader opened and has not said they applied to. Static: the browser fills it with the reader's own. */
export default async function TrackingPage() {
	const t = await getTranslations('Tracking')

	return (
		<>
			<main className='mx-auto w-full max-w-5xl flex-1 px-4 pt-2 pb-8 sm:pt-4 sm:pb-10'>
				<TrackingTabs current='OPENED' />
				<div className='flex items-start justify-between gap-3'>
					{/* TrackingBoard gives it the focus (TITLES) when the row that had it goes. */}
					<h1 id='opened-title' tabIndex={-1} className='text-2xl font-semibold tracking-tight text-balance outline-none sm:text-[1.75rem]'>
						{t('titles.OPENED')}
					</h1>
					<LocalBackup />
				</div>
				<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('intro.OPENED')}</p>
				<div className='mt-6'>
					<Suspense fallback={<JobListSkeleton />}>
						<TrackingBoard view='OPENED' />
					</Suspense>
				</div>
			</main>
			<SiteFooter />
		</>
	)
}
