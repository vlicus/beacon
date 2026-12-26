'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FetchError } from 'ofetch'
import { createStore } from '@lib/browser-store'
import { closeToast } from '@lib/toasts'
import { addMark, keyOf, parseMarks, putTracked, SESSION_COOKIE, toOpenedJob, trackJob } from '@lib/tracking'
import Tracking from '@models/tracking'

import type { Job } from '@lib/schemas/job'
import type { OpenedJob, TrackedJob, TrackedKey, TrackingResponse, TrackingStatus } from '@lib/schemas/tracking'

/** The jobs opened without an account, and those an account could not save yet. */
const marks = createStore('beacon:opened', parseMarks)

const sessionListeners = new Set<() => void>()
const session = {
	subscribe(listener: () => void) {
		sessionListeners.add(listener)
		return () => sessionListeners.delete(listener)
	},
	/** The server sets and clears this cookie with the real session, which the browser can't read. */
	get: () => document.cookie.split('; ').includes(`${SESSION_COOKIE}=1`),
	server: () => false,
	changed() {
		for (const listener of sessionListeners) listener()
	}
}

const isSignedOut = (error: unknown) => error instanceof FetchError && error.status === 401

const removeMarks = (sent: OpenedJob[]) => {
	const keys = new Set(sent.map(keyOf))
	marks.set(marks.get().filter(mark => !keys.has(keyOf(mark))))
}

// Once per page load, whatever the number of components that use the hook.
let marksSent = false

/**
 * The jobs the reader opened and, with an account, their tracking. Without one it never asks the server. Needs a
 * QueryClientProvider above.
 */
export function useAccountTracking() {
	const queryClient = useQueryClient()
	const signedIn = useSyncExternalStore(session.subscribe, session.get, session.server)
	const opened = useSyncExternalStore(marks.subscribe, marks.get, () => marks.server)
	const [failed, setFailed] = useState(false)
	const options = Tracking.queryOptions(signedIn)
	const { queryKey } = options
	const query = useQuery(options)

	const jobs = useMemo(() => {
		if (!signedIn) return []
		return query.data?.jobs ?? []
	}, [signedIn, query.data])
	const tracked = useMemo(() => new Set(jobs.map(keyOf)), [jobs])
	const marked = useMemo(() => new Set([...tracked, ...opened.map(keyOf)]), [tracked, opened])

	/** Forgets the account in this browser. The server's answer has already cleared its cookies. */
	function forget() {
		queryClient.removeQueries({ queryKey })
		session.changed()
	}

	function change(update: (jobs: TrackedJob[]) => TrackedJob[]) {
		queryClient.setQueryData<TrackingResponse>(queryKey, data => {
			if (data) return { ...data, jobs: update(data.jobs) }
		})
	}

	// The session ended: the answer cleared the cookie, so read it again.
	useEffect(() => {
		if (isSignedOut(query.error)) session.changed()
	}, [query.error])

	// The jobs opened before signing in, or that failed to save, go to the account.
	useEffect(() => {
		if (!query.isSuccess || !signedIn || marksSent) return
		// Also with nothing to send: from here on, open() sends each job itself.
		marksSent = true
		if (opened.length === 0) return
		Tracking.add(opened).then(
			() => {
				removeMarks(opened)
				return queryClient.invalidateQueries({ queryKey: ['tracking'] })
			},
			// They stay in the browser for the next load.
			() => {}
		)
	}, [query.isSuccess, signedIn, opened, queryClient])

	async function open(job: Job) {
		const mark = toOpenedJob(job, new Date())
		if (tracked.has(keyOf(mark))) return
		marks.set(addMark(marks.get(), mark))
		if (!signedIn) return
		try {
			await Tracking.add([mark])
		} catch (error) {
			// The mark stays, and the next load sends it.
			if (isSignedOut(error)) forget()
			return
		}
		change(current => trackJob(current, mark))
		removeMarks([mark])
	}

	/** Shows the change at once, and takes back only that job's if the server refuses it. */
	async function save(job: TrackedKey, update: (jobs: TrackedJob[]) => TrackedJob[], send: () => Promise<unknown>) {
		setFailed(false)
		// An answer on its way would bring the old status back.
		await queryClient.cancelQueries({ queryKey })
		const before = queryClient.getQueryData(queryKey)?.jobs.find(item => keyOf(item) === keyOf(job))
		change(update)
		try {
			await send()
		} catch (error) {
			if (isSignedOut(error)) return forget()
			change(current => {
				if (before) return putTracked(current, before)
				return current.filter(item => keyOf(item) !== keyOf(job))
			})
			// It says the change was made.
			closeToast()
			setFailed(true)
		}
	}

	function setStatus(job: TrackedJob, status: TrackingStatus) {
		const next = { ...job, status, updated_at: new Date().toISOString() }
		return save(
			job,
			current =>
				current.map(item => {
					if (keyOf(item) === keyOf(job)) return next
					return item
				}),
			() => Tracking.setStatus(job, status)
		)
	}

	function remove(job: TrackedKey) {
		return save(
			job,
			current => current.filter(item => keyOf(item) !== keyOf(job)),
			() => Tracking.remove(job)
		)
	}

	/** Takes back a change: the job as it was, also if it was removed. */
	function restore(job: TrackedJob) {
		return save(
			job,
			current => putTracked(current, job),
			async () => {
				// Does nothing if the account still has the job.
				const { source, external_id, title, company, url, created_at } = job
				await Tracking.add([{ source, external_id, title, company, url, opened_at: created_at }])
				await Tracking.setStatus(job, job.status)
			}
		)
	}

	/** Both throw when the server fails: nothing has changed then. */
	async function signOut(everywhere = false) {
		await Tracking.signOut(everywhere)
		marks.set([])
		forget()
	}

	async function deleteAccount() {
		await Tracking.deleteAccount()
		marks.set([])
		forget()
	}

	return {
		signedIn,
		email: query.data?.email,
		jobs,
		/** Shown as opened. */
		marked,
		/** Left out of the job list: only an account moves jobs to the tracking page. */
		tracked,
		isPending: signedIn && query.isPending,
		isError: signedIn && query.isError,
		retry: async () => {
			await query.refetch()
		},
		failed,
		open,
		setStatus,
		remove,
		restore,
		signOut,
		deleteAccount
	}
}
