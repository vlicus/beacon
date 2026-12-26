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
import { closeToast, showToast } from '@lib/toasts'
import { jobsWithStatus, keyOf } from '@lib/tracking'

import type { TrackedJob, TrackingStatus } from '@lib/schemas/tracking'

/** Each page's h1, which takes the focus when a row goes. Three ids: Next keeps the page just left in the DOM. */
const TITLES: Record<TrackingStatus, string> = { OPENED: 'opened-title', APPLIED: 'applied-title', ARCHIVED: 'archived-title' }

/** Each page shows one status. */
type Props = { view: TrackingStatus }

/** The jobs with the page's status or, with the accounts on, the invitation to sign in. */
export function TrackingBoard(context: Props) {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<Board {...context} />
		</QueryClientProvider>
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
					<Render.If value={ACCOUNTS}>
						<AccountActions email={tracking.email} signOut={tracking.signOut} deleteAccount={tracking.deleteAccount} />
					</Render.If>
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
							href='/privacy'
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
	const { jobs, failed, setStatus, remove, restore } = context.tracking
	const t = useTranslations('Tracking')
	// Only the browser renders this, once the jobs are in.
	const now = useNow({ updateInterval: 60_000 })
	const shown = jobsWithStatus(jobs, view)
	let failure = t('localFailed')
	if (ACCOUNTS) failure = t('saveFailed')
	const isLeaving = useRef(false)

	// A row that goes to another page, or for good, takes the focus with it: give it to the title.
	useEffect(() => {
		if (!isLeaving.current) return
		isLeaving.current = false
		document.getElementById(TITLES[view])?.focus({ preventScroll: true })
	}, [jobs, view])

	/** Says where the job went, and offers to bring it back as it was. */
	function announce(title: string, job: TrackedJob) {
		showToast({
			title,
			description: job.title,
			actionProps: {
				children: t('undo'),
				onClick: () => {
					restore(job)
					closeToast()
					// The button goes with the toast. If the reader is on another page by now, this title is hidden and nothing happens.
					document.getElementById(TITLES[view])?.focus({ preventScroll: true })
				}
			}
		})
	}

	return (
		<div className='grid gap-8'>
			<Render.If value={failed}>
				<Alert variant='destructive'>
					<Alert.Title>{failure}</Alert.Title>
				</Alert>
			</Render.If>
			<Render value={shown.length}>
				<Render.If>
					<ul className='divide-y border-y'>
						{shown.map(job => (
							<li key={keyOf(job)}>
								<TrackedRow
									job={job}
									now={now}
									onStatus={next => {
										isLeaving.current = true
										setStatus(job, next)
										announce(t(`moved.${next}`), job)
									}}
									onRemove={() => {
										isLeaving.current = true
										remove(job)
										announce(t('removed'), job)
									}}
								/>
							</li>
						))}
					</ul>
				</Render.If>
				<Render.Else>
					<p className='border-y py-10 text-pretty text-muted-foreground'>{t(`empty.${view}`)}</p>
				</Render.Else>
			</Render>
		</div>
	)
}
