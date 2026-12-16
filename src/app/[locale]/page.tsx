import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { JobBoard } from '@components/jobs/job-board'
import { JobListSkeleton } from '@components/jobs/job-list'
import { Analytics } from '@vercel/analytics/next'

// Title and description come from the layout. Filtered URLs (?tech=react) point here as the canonical page.
export const metadata: Metadata = { alternates: { canonical: '/' } }

export default async function HomePage() {
	const t = await getTranslations('Home')

	return (
		<main className='mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10'>
			<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
			<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('subtitle')}</p>
			<div className='mt-8'>
				<Suspense fallback={<JobListSkeleton />}>
					<JobBoard />
					<Analytics />
				</Suspense>
			</div>
		</main>
	)
}
