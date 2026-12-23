import { queryOptions as createQueryOptions } from '@tanstack/react-query'
import type { OpenedJob, TrackedKey, TrackingResponse, TrackingStatus } from '@lib/schemas/tracking'
import $fetch from '@utils/fetch'

// Everything the browser asks about the reader's account goes through here. Only memory keeps the answers.

const URL = '/api/tracking'

const keyBody = ({ source, external_id }: TrackedKey) => ({ source, external_id })

function queryOptions(signedIn: boolean) {
	return createQueryOptions({
		queryKey: ['tracking'],
		queryFn: ({ signal }) => $fetch<TrackingResponse>(URL, { signal }),
		enabled: signedIn,
		// The job list waits for this answer: on a failure it shows whole instead of waiting for more tries.
		retry: false
	})
}

/** keepalive: it still arrives if the reader leaves the page right after opening the job. */
function add(jobs: OpenedJob[]) {
	return $fetch(URL, { method: 'POST', body: { jobs }, keepalive: jobs.length === 1 })
}

function setStatus(key: TrackedKey, status: TrackingStatus) {
	return $fetch(URL, { method: 'PATCH', body: { ...keyBody(key), status } })
}

function remove(key: TrackedKey) {
	return $fetch(URL, { method: 'DELETE', body: keyBody(key) })
}

function signOut(everywhere: boolean) {
	let url = '/api/auth/logout'
	if (everywhere) url += '?scope=global'
	return $fetch(url, { method: 'POST' })
}

function deleteAccount() {
	return $fetch('/api/account', { method: 'DELETE' })
}

const Tracking = { queryOptions, add, setStatus, remove, signOut, deleteAccount }

export default Tracking
