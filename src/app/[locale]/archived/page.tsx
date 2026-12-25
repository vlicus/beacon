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
	return { title: t('archivedMetaTitle'), description: t('archivedMetaDescription'), alternates: { canonical: getPathname({ href: '/archived', locale: await getLocale() }) }, robots: { index: false } }
}

/** The jobs the reader put aside. Static: the browser fills it with the reader's own. */
export default async function ArchivedPage() {
	const t = await getTranslations('Tracking')

	return (
		<>
			<main className='mx-auto w-full max-w-5xl flex-1 px-4 pt-2 pb-8 sm:pt-4 sm:pb-10'>
				<TrackingTabs current='ARCHIVED' />
				<div className='flex items-start justify-between gap-3'>
					{/* TrackingBoard gives it the focus (TITLES) when the row that had it goes. */}
					<h1 id='archived-title' tabIndex={-1} className='text-2xl font-semibold tracking-tight text-balance outline-none sm:text-[1.75rem]'>
						{t('titles.ARCHIVED')}
					</h1>
					<LocalBackup />
				</div>
				<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('intro.ARCHIVED')}</p>
				<div className='mt-6'>
					<Suspense fallback={<JobListSkeleton />}>
						<TrackingBoard view='ARCHIVED' />
					</Suspense>
				</div>
			</main>
			<SiteFooter />
		</>
	)
}
