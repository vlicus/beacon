'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { JobCard } from '@components/jobs/job-card'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Skeleton } from '@components/ui/skeleton'
import { Link } from '@i18n/navigation'
import { useHiddenJobs } from '@hooks/use-hidden-jobs'
import { useTracking } from '@hooks/use-tracking'
import { ACCOUNTS } from '@lib/accounts'
import { closeToast, showToast } from '@lib/toasts'
import { keyOf, visibleJobs } from '@lib/tracking'
import Jobs, { type JobFilters } from '@models/jobs'

import type { Job } from '@lib/schemas/job'

type Props = { filters: JobFilters; now: Date }

export function JobList(context: Props) {
	const { filters, now } = context
	const t = useTranslations('Jobs')
	const tTracking = useTranslations('Tracking')
	const sentinel = useRef<HTMLDivElement>(null)
	// A new filters object is a new key: the list starts again from page 1.
	const query = useInfiniteQuery(Jobs.queryOptions(filters))
	const count = useQuery(Jobs.countQueryOptions(filters))
	const tracking = useTracking()
	const hidden = useHiddenJobs(Jobs.toQuery(filters), tracking.tracked, tracking.isPending)
	const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query

	// Loads the next page before the reader reaches the end. After a failed page it waits for the button.
	useEffect(() => {
		const target = sentinel.current
		if (!target || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
		const observer = new IntersectionObserver(
			entries => {
				// One call can carry several entries (out, then back in): the last one is the current state.
				if (entries[entries.length - 1].isIntersecting) fetchNextPage()
			},
			{ rootMargin: '0px 0px 800px 0px' }
		)
		observer.observe(target)
		return () => observer.disconnect()
		// tracking.isPending: the sentinel is only there once the tracking has loaded.
	}, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, tracking.isPending])

	function openJob(job: Job) {
		tracking.open(job)
		// Already there, or, with the accounts on, only marked until the reader signs in.
		if (tracking.tracked.has(keyOf(job)) || (ACCOUNTS && !tracking.signedIn)) return
		// Its time stops while the reader is in the job's tab, so it is still here when they come back.
		showToast({
			title: tTracking('saved'),
			description: job.title,
			actionProps: {
				children: tTracking('undo'),
				onClick: () => {
					tracking.remove(job)
					closeToast()
				}
			}
		})
	}

	// With an account, the tracked jobs are left out: showing them first would make the list jump.
	if (query.isPending || tracking.isPending) return <JobListSkeleton board />
	if (!query.data) {
		return (
			<Alert variant='destructive'>
				<Alert.Title>{t('errorTitle')}</Alert.Title>
				<Alert.Description className='grid gap-3'>
					<p>{t('errorHint')}</p>
					<Button variant='outline' className='w-fit' onClick={() => query.refetch()}>
						{t('retry')}
					</Button>
				</Alert.Description>
			</Alert>
		)
	}

	// Offset pages can repeat a job when the scraper adds rows between two requests.
	const jobs = [...new Map(query.data.pages.flatMap(page => page.jobs).map(job => [job.id, job])).values()]
	if (jobs.length === 0) {
		// A spelling correction of the query that finds jobs: offered, never searched in its place.
		const suggested = query.data.pages[0].suggested_q ?? ''
		return (
			<div role='status' className='grid gap-1 border-t py-10'>
				<p className='font-medium'>{t('emptyTitle')}</p>
				<Render.If value={suggested}>
					<p className='text-sm'>
						{t.rich('didYouMean', {
							query: suggested,
							link: chunks => (
								<Link
									href={{ pathname: '/', query: Jobs.toQuery({ ...filters, q: suggested }) }}
									className='rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
									{chunks}
								</Link>
							)
						})}
					</p>
				</Render.If>
				<p className='text-sm text-muted-foreground'>{t('emptyHint')}</p>
			</div>
		)
	}

	const visible = visibleJobs(jobs, hidden, tracking.tracked)
	const hiddenCount = jobs.length - visible.length
	if (visible.length === 0 && !hasNextPage) {
		return (
			<div role='status' className='grid gap-1 border-t py-10'>
				<p className='font-medium'>{t('allTrackedTitle')}</p>
				<p className='text-sm text-muted-foreground'>{t('allTrackedHint')}</p>
			</div>
		)
	}

	let moreLabel = t('loadMore')
	if (isFetchingNextPage) moreLabel = t('loadingMore')
	else if (isFetchNextPageError) moreLabel = t('retryMore')

	let summary: ReactNode = t('summary', { count: visible.length })
	if (count.data) {
		// The count and the pages are cached apart, so a scraper run between them can leave the count behind.
		// Only the tracked jobs loaded so far are taken off the total: the server does not know the others.
		summary = t.rich('summaryOfTotal', {
			count: visible.length,
			total: Math.max(count.data.total, jobs.length) - hiddenCount,
			strong: chunks => <strong className='font-semibold text-foreground'>{chunks}</strong>
		})
	}

	return (
		<div>
			<p role='status' className='pb-2 text-sm text-pretty text-muted-foreground'>
				{summary}
				<Render.If value={hasNextPage}> · {t('scrollForMore')}</Render.If>
			</p>
			<ul className='divide-y border-y'>
				{visible.map(job => (
					<li key={job.id}>
						<JobCard job={job} now={now} selectedTechs={filters.tech} country={filters.country} opened={tracking.marked.has(keyOf(job))} onOpen={openJob} />
					</li>
				))}
			</ul>
			<div ref={sentinel} className='py-6'>
				<Render value={hasNextPage}>
					<Render.If>
						{/* Stays focusable while loading, so a keyboard user who pressed it keeps their place. */}
						<Button variant='outline' disabled={isFetchingNextPage} focusableWhenDisabled onClick={() => fetchNextPage()}>
							{moreLabel}
						</Button>
					</Render.If>
					<Render.Else>
						<p className='text-sm text-muted-foreground'>{t('end')}</p>
					</Render.Else>
				</Render>
			</div>
		</div>
	)
}

type SkeletonProps = {
	/** The home page's list, which has a count line above it and a date in each card. The tracking pages have neither. */
	board?: boolean
}

/** Stable placeholder rows: the page's prerendered shell shows them until the server's list streams in, and the list while a new filter loads. */
export function JobListSkeleton(context: SkeletonProps) {
	const { board = false } = context
	const t = useTranslations('Jobs')
	return (
		<div>
			<p role='status' className='sr-only'>
				{t('loading')}
			</p>
			<Render.If value={board}>
				<div aria-hidden className='pb-2'>
					<Skeleton className='my-0.5 h-4 w-72 max-w-full motion-reduce:animate-none' />
				</div>
			</Render.If>
			<ul aria-hidden className='divide-y border-y'>
				{[0, 1, 2, 3, 4, 5].map(row => (
					<li key={row} className='grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[1fr_auto]'>
						<div className='grid gap-2'>
							<Skeleton className='h-5 w-2/3 motion-reduce:animate-none' />
							<Skeleton className='h-4 w-1/3 motion-reduce:animate-none' />
							<Skeleton className='h-4 w-1/4 motion-reduce:animate-none' />
						</div>
						<Render.If value={board}>
							<Skeleton className='h-4 w-20 motion-reduce:animate-none' />
						</Render.If>
					</li>
				))}
			</ul>
		</div>
	)
}
