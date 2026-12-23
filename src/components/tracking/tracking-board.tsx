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
import { groupTracked, keyOf } from '@lib/tracking'

import type { TrackedJob, TrackingStatus } from '@lib/schemas/tracking'

/** The page's h1, which takes the focus when the group a row was in is gone. */
export const TRACKING_TITLE = 'tracking-title'

const groupId = (status: TrackingStatus) => `tracking-${status}`

/** The tracking page: the reader's jobs by status or, with the accounts on, the invitation to sign in. */
export function TrackingBoard() {
	return (
		<QueryClientProvider client={getQueryClient()}>
			<Board />
		</QueryClientProvider>
	)
}

function Board() {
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
					<TrackedJobs tracking={tracking} />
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

function TrackedJobs(context: { tracking: Tracking }) {
	const { jobs, failed, setStatus, remove } = context.tracking
	const t = useTranslations('Tracking')
	// Only the browser renders this, once the jobs are in.
	const now = useNow({ updateInterval: 60_000 })
	const groups = groupTracked(jobs)
	let failure = t('localFailed')
	if (ACCOUNTS) failure = t('saveFailed')
	const leaving = useRef<TrackingStatus>(undefined)

	// A row that moves or goes takes the focus with it: give it to its group, or to the page's title if that went too.
	useEffect(() => {
		if (!leaving.current) return
		const heading = document.getElementById(groupId(leaving.current)) ?? document.getElementById(TRACKING_TITLE)
		leaving.current = undefined
		heading?.focus({ preventScroll: true })
	}, [jobs])

	const rows = (status: TrackingStatus) => (
		<ul className='divide-y border-y'>
			{groups[status].map((job: TrackedJob) => (
				<li key={keyOf(job)}>
					<TrackedRow
						job={job}
						now={now}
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
			<Render.If value={jobs.length === 0}>
				<p className='border-y py-10 text-pretty text-muted-foreground'>{t('empty')}</p>
			</Render.If>
			{(['OPENED', 'APPLIED'] as const).map(status => (
				<Render.If key={status} value={groups[status].length}>
					<section aria-labelledby={groupId(status)} className='grid gap-3'>
						<h2 id={groupId(status)} tabIndex={-1} className='text-lg font-semibold tracking-tight outline-none'>
							{t(`groups.${status}`)}
						</h2>
						{rows(status)}
					</section>
				</Render.If>
			))}
			{/* Folded, grey and without a number: this list must not read as a pile of rejections. */}
			<Render.If value={groups.ARCHIVED.length}>
				<details className='group/archived text-muted-foreground'>
					<summary
						id={groupId('ARCHIVED')}
						className='flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm font-medium outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden'>
						{t('groups.ARCHIVED')}
						<Icon icon='lucide:chevron-down' aria-hidden className='size-4 transition-transform group-open/archived:rotate-180 motion-reduce:transition-none' />
					</summary>
					<div className='pt-3'>{rows('ARCHIVED')}</div>
				</details>
			</Render.If>
		</div>
	)
}
