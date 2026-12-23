'use client'

import { useEffect, useRef } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { useNow, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import Render from '@components/render'
import { JobListSkeleton } from '@components/jobs/job-list'
import { AccountActions } from '@components/tracking/account-actions'
import { TrackedRow } from '@components/tracking/tracked-row'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { useInBrowser } from '@hooks/use-in-browser'
import { useTracking, type Tracking } from '@hooks/use-tracking'
import { Link } from '@i18n/navigation'
import { ACCOUNTS } from '@lib/accounts'
import getQueryClient from '@lib/query-client'
import { activeCount, groupTracked, keyOf } from '@lib/tracking'
import cn from '@utils/cn'

import type { ReactNode } from 'react'
import type { TrackedJob, TrackingStatus } from '@lib/schemas/tracking'

/** Each page's h1, which takes the focus when a row goes and its group has no heading left. Two ids: Next keeps the page just left in the DOM. */
const TITLES = { TRACKING: 'tracking-title', ARCHIVED: 'archived-title' }

const groupId = (status: TrackingStatus) => `tracking-${status}`

type Props = { view: 'TRACKING' | 'ARCHIVED' }

/** The tracking page, with the active jobs by status, or the archived one. Either way, with the accounts on, the invitation to sign in. */
export function TrackingBoard(context: Props) {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<Board {...context} />
		</QueryClientProvider>
	)
}

/** How many jobs the page holds, for its h1. */
export function TrackingCount(context: Props) {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<Count {...context} />
		</QueryClientProvider>
	)
}

function Count(context: Props) {
	const { view } = context
	const { jobs } = useTracking()
	let count = activeCount(jobs)
	if (view === 'ARCHIVED') count = jobs.length - count

	// Only the browser knows the number: its room is kept, so a title that wraps does not move the page.
	return (
		<span className={cn('inline-block rounded-full bg-primary/10 px-2.5 align-middle text-base leading-7 font-medium text-primary tabular-nums', { invisible: count === 0 })}>
			{count}
		</span>
	)
}

function Board(context: Props) {
	const { view } = context
	const t = useTranslations('Tracking')
	const tracking = useTracking()

	// Only the browser knows the reader's jobs: the prerendered page must not say there are none.
	const inBrowser = useInBrowser()
	const needsAccount = ACCOUNTS && !tracking.signedIn
	const isPending = !needsAccount && (tracking.isPending || !inBrowser)
	const isReady = !needsAccount && !isPending && !tracking.isError

	return (
		<>
			<Render.If value={needsAccount}>
				<SignIn />
			</Render.If>
			<Render.If value={isPending}>
				<JobListSkeleton />
			</Render.If>
			<Render.If value={tracking.isError}>
				<Alert variant='destructive'>
					<Alert.Title>{t('errorTitle')}</Alert.Title>
					<Alert.Description>
						<Button variant='outline' className='mt-2 w-fit' onClick={tracking.retry}>
							{t('retry')}
						</Button>
					</Alert.Description>
				</Alert>
			</Render.If>
			<Render.If value={isReady}>
				<div className='grid gap-10'>
					<TrackedJobs view={view} tracking={tracking} />
					<Render value={ACCOUNTS}>
						<Render.If>
							<AccountActions email={tracking.email} signOut={tracking.signOut} deleteAccount={tracking.deleteAccount} />
						</Render.If>
						<Render.Else>
							<p className='text-sm text-pretty text-muted-foreground'>{t('localNote')}</p>
						</Render.Else>
					</Render>
				</div>
			</Render.If>
		</>
	)
}

function SignIn() {
	const t = useTranslations('Tracking')
	// The login came back without a session.
	const failed = useSearchParams().get('error') === 'login'

	return (
		<section className='grid max-w-2xl justify-items-start gap-4'>
			<Render.If value={failed}>
				<Alert variant='destructive'>
					<Alert.Title>{t('loginFailed')}</Alert.Title>
				</Alert>
			</Render.If>
			<p className='text-pretty'>{t('signInIntro')}</p>
			<form action='/api/auth/login' method='post'>
				<Button type='submit' size='lg'>
					<Icon icon='fa:google' aria-hidden />
					{t('signIn')}
				</Button>
			</form>
			<p className='text-sm text-pretty text-muted-foreground'>
				{t.rich('accountNote', {
					link: chunks => (
						<Link
							href='/privacidad'
							className='rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
							{chunks}
						</Link>
					)
				})}
			</p>
		</section>
	)
}

function TrackedJobs(context: Props & { tracking: Tracking }) {
	const { view } = context
	const { jobs, failed, setStatus, remove } = context.tracking
	const t = useTranslations('Tracking')
	// Only the browser renders this, once the jobs are in.
	const now = useNow({ updateInterval: 60_000 })
	const groups = groupTracked(jobs)
	const isArchive = view === 'ARCHIVED'
	let failure = t('localFailed')
	if (ACCOUNTS) failure = t('saveFailed')
	const leaving = useRef<TrackingStatus>(undefined)

	// A row that moves or goes takes the focus with it: give it to its group, or to the page's title if that went too.
	useEffect(() => {
		if (!leaving.current) return
		const heading = document.getElementById(groupId(leaving.current)) ?? document.getElementById(TITLES[view])
		leaving.current = undefined
		heading?.focus({ preventScroll: true })
	}, [jobs, view])

	const rows = (status: TrackingStatus, heading?: 'h2') => (
		<ul className='divide-y border-y'>
			{groups[status].map((job: TrackedJob) => (
				<li key={keyOf(job)}>
					<TrackedRow
						job={job}
						now={now}
						heading={heading}
						onStatus={next => {
							leaving.current = status
							setStatus(job, next)
						}}
						onRemove={() => {
							leaving.current = status
							remove(job)
						}}
					/>
				</li>
			))}
		</ul>
	)

	return (
		<div className='grid gap-8'>
			<Render.If value={failed}>
				<Alert variant='destructive'>
					<Alert.Title>{failure}</Alert.Title>
				</Alert>
			</Render.If>
			<Render value={isArchive}>
				<Render.If>
					<Render value={groups.ARCHIVED.length}>
						<Render.If>{rows('ARCHIVED', 'h2')}</Render.If>
						<Render.Else>
							<Empty>{t('archivedEmpty')}</Empty>
						</Render.Else>
					</Render>
				</Render.If>
				<Render.Else>
					<Render.If value={activeCount(jobs) === 0}>
						<Empty>{t('empty')}</Empty>
					</Render.If>
					{/* Without a heading: these come first, right under the page's intro. */}
					<Render.If value={groups.OPENED.length}>{rows('OPENED', 'h2')}</Render.If>
					<Render.If value={groups.APPLIED.length}>
						<section aria-labelledby={groupId('APPLIED')} className='grid gap-3'>
							<h2 id={groupId('APPLIED')} tabIndex={-1} className='text-lg font-semibold tracking-tight outline-none'>
								{t('groups.APPLIED')}
							</h2>
							{rows('APPLIED')}
						</section>
					</Render.If>
				</Render.Else>
			</Render>
		</div>
	)
}

function Empty(context: { children: ReactNode }) {
	return <p className='border-y py-10 text-pretty text-muted-foreground'>{context.children}</p>
}
