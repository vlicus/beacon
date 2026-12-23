import type { z } from 'zod'
import type { Job } from '@lib/schemas/job'
import { COMPANY_MAX, OpenedJobSchema, TITLE_MAX, TrackedJobSchema, type OpenedJob, type TrackedJob, type TrackedKey, type TrackingStatus } from '@lib/schemas/tracking'

/** Tells the browser there is a session, and nothing else: the session itself is encrypted and out of its reach. */
export const SESSION_COOKIE = 'BEACON_SESSION'

/** The most opened jobs a browser keeps, and the most one request saves. */
export const MARKS_MAX = 200

export function keyOf({ source, external_id }: TrackedKey) {
	return `${source}:${external_id}`
}

// slice() can split an emoji, and Postgres rejects a lone surrogate.
const cut = (text: string, max: number) => text.slice(0, max).toWellFormed()

export function toOpenedJob(job: Job, now: Date): OpenedJob {
	return {
		source: job.source,
		external_id: job.external_id,
		title: cut(job.title, TITLE_MAX),
		company: cut(job.company, COMPANY_MAX),
		url: job.url,
		opened_at: now.toISOString()
	}
}

/** The list a browser stored. Anything that does not read as `schema` is left out: the reader or an old version may have changed it. */
function parseStored<T>(raw: string | null, schema: z.ZodType<T>): T[] {
	let stored: unknown
	try {
		stored = JSON.parse(raw ?? '[]')
	} catch {
		return []
	}
	if (!Array.isArray(stored)) return []
	return stored.flatMap(item => schema.safeParse(item).data ?? [])
}

export const parseMarks = (raw: string | null) => parseStored(raw, OpenedJobSchema)

export const parseTracked = (raw: string | null) => parseStored(raw, TrackedJobSchema)

/** Opening a tracked job again changes nothing: one already applied to stays so. */
export function trackJob(jobs: TrackedJob[], { opened_at, ...copy }: OpenedJob): TrackedJob[] {
	if (jobs.some(job => keyOf(job) === keyOf(copy))) return jobs
	return [...jobs, { ...copy, status: 'OPENED', created_at: opened_at, updated_at: opened_at }]
}

export function addMark(marks: OpenedJob[], mark: OpenedJob): OpenedJob[] {
	if (marks.some(item => keyOf(item) === keyOf(mark))) return marks
	const newestFirst = [...marks, mark].sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at))
	return newestFirst.slice(0, MARKS_MAX)
}

/** The list without the jobs in `hidden` (useHiddenJobs), except those no longer tracked, which come back. */
export function visibleJobs(jobs: Job[], hidden: ReadonlySet<string>, tracked: ReadonlySet<string>): Job[] {
	return jobs.filter(job => !hidden.has(keyOf(job)) || !tracked.has(keyOf(job)))
}

/** The latest change first. */
export function groupTracked(jobs: TrackedJob[]): Record<TrackingStatus, TrackedJob[]> {
	const sorted = [...jobs].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
	const withStatus = (status: TrackingStatus) => sorted.filter(job => job.status === status)
	return { OPENED: withStatus('OPENED'), APPLIED: withStatus('APPLIED'), ARCHIVED: withStatus('ARCHIVED') }
}

export function activeCount(jobs: TrackedJob[]) {
	return jobs.filter(job => job.status !== 'ARCHIVED').length
}
