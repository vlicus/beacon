import type { Metadata } from 'next'
import { cacheLife, io } from 'next/cache'
import { Suspense } from 'react'
import { dehydrate, QueryClient } from '@tanstack/react-query'
import { getTranslations } from 'next-intl/server'
import { JobBoard } from '@components/jobs/job-board'
import { JobBoardSkeleton } from '@components/jobs/job-board-skeleton'
import { TrackingTabs } from '@components/tracking/board-tabs'
import { JobsQuerySchema, type JobFilters, type JobsQuery } from '@lib/schemas/jobs-query'
import { queryJobs } from '@lib/server/jobs'
import { db } from '@lib/server/supabase'
import Jobs from '@models/jobs'

// Title and description come from the layout. Filtered URLs (?tech=react) point here as the canonical page.
export const metadata: Metadata = { alternates: { canonical: '/' } }

type SearchParams = Awaited<PageProps<'/[locale]'>['searchParams']>

/** The page's search params as the URLSearchParams that Jobs.fromParams reads. A repeated key arrives as an array. */
function toURLSearchParams(searchParams: SearchParams) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(searchParams)) {
		if (Array.isArray(value)) {
			for (const item of value) params.append(key, item)
		} else if (value !== undefined) {
			params.append(key, value)
		}
	}
	return params
}

/**
 * A country's first page without filters, the one most visits open. The jobs change twice a day, and the database
 * can take seconds after a quiet while: a copy up to a day old shows at once while a new one loads behind it.
 * Remote, because an instance's own memory rarely lasts from one visit to the next on Vercel.
 */
async function cachedFirstPage(country: JobFilters['country']) {
	'use cache: remote'
	cacheLife('hours')
	return queryJobs(db, JobsQuerySchema.parse({ country }))
}

/** Filtered searches go to the database: they have too many combinations for a copy to be used twice. */
function firstPage(query: JobsQuery) {
	const filtered = Jobs.toQuery({ ...query, country: undefined, page: undefined }) !== ''
	if (filtered) return queryJobs(db, query)
	return cachedFirstPage(query.country)
}

type Props = { searchParams: Promise<SearchParams> }

/** The board with its first page of jobs fetched here, so the jobs are in the HTML that people and search engines get. */
async function ServerJobBoard(context: Props) {
	const searchParams = await context.searchParams
	const filters = Jobs.fromParams(toURLSearchParams(searchParams))
	// The jobs and the current time belong to each request. Awaiting searchParams is not enough: a link
	// prefetch already knows them and would prerender this part (Partial Prefetching).
	await io()

	const queryClient = new QueryClient()
	try {
		// The browser's options, but reading the database directly instead of calling /api/jobs.
		await queryClient.infiniteQuery({
			...Jobs.queryOptions(filters),
			queryFn: ({ pageParam }) => firstPage({ ...filters, page: pageParam })
		})
	} catch (error) {
		// Nothing is cached, so the browser fetches the page itself and shows its own error if that fails too.
		console.error('Home page jobs:', error)
	}

	return <JobBoard state={dehydrate(queryClient)} now={new Date()} />
}

export default async function HomePage(context: PageProps<'/[locale]'>) {
	const { searchParams } = context
	const t = await getTranslations('Home')

	return (
		<main className='mx-auto w-full max-w-5xl flex-1 px-4 pt-2 pb-8 sm:pt-4 sm:pb-10'>
			<TrackingTabs current='JOBS' />
			<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
			<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('subtitle')}</p>
			<div className='mt-8'>
				<Suspense fallback={<JobBoardSkeleton />}>
					<ServerJobBoard searchParams={searchParams} />
				</Suspense>
			</div>
		</main>
	)
}
