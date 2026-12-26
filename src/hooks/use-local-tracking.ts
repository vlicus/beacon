'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { createStore } from '@lib/browser-store'
import { keyOf, mergeTracked, parseTracked, putTracked, toOpenedJob, trackJob } from '@lib/tracking'

import type { Tracking } from '@hooks/use-tracking'
import type { Job } from '@lib/schemas/job'
import type { TrackedJob, TrackedKey, TrackingStatus } from '@lib/schemas/tracking'

// shortcut: no limit on the number of jobs, about 10,000 fit in localStorage. Move to IndexedDB if someone gets there.
const store = createStore('beacon:tracked', parseTracked)

const nothing = async () => {}

/** Adds the jobs of a backup file to this browser's, and says how many were new or changed. */
export function restoreTracked(backup: TrackedJob[]) {
	const { jobs, added, updated } = mergeTracked(store.get(), backup)
	store.set(jobs)
	return { added, updated }
}

/** The tracking without accounts: all of it stays in this browser, and no request carries it. */
export function useLocalTracking(): Tracking {
	const jobs = useSyncExternalStore(store.subscribe, store.get, () => store.server)
	const failed = useSyncExternalStore(store.subscribe, store.isUnsaved, () => false)
	const tracked = useMemo(() => new Set(jobs.map(keyOf)), [jobs])

	async function open(job: Job) {
		store.set(trackJob(store.get(), toOpenedJob(job, new Date())))
	}

	async function setStatus(job: TrackedJob, status: TrackingStatus) {
		const next = { ...job, status, updated_at: new Date().toISOString() }
		store.set(
			store.get().map(item => {
				if (keyOf(item) === keyOf(job)) return next
				return item
			})
		)
	}

	async function remove(job: TrackedKey) {
		store.set(store.get().filter(item => keyOf(item) !== keyOf(job)))
	}

	async function restore(job: TrackedJob) {
		store.set(putTracked(store.get(), job))
	}

	return {
		signedIn: false,
		email: undefined,
		jobs,
		marked: tracked,
		tracked,
		isPending: false,
		isError: false,
		retry: nothing,
		failed,
		open,
		setStatus,
		remove,
		restore,
		signOut: nothing,
		deleteAccount: nothing
	}
}
