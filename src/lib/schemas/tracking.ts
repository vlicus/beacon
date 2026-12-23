import { z } from 'zod'

// The limits match the checks of public.tracked_jobs (supabase/pending): a longer value would fail the insert.
export const TITLE_MAX = 300
export const COMPANY_MAX = 200

/** OPENED: opened from Beacon, not known to be applied to. ARCHIVED never asks why: tracking must not read as rejections. */
export const TRACKING_STATUS = ['OPENED', 'APPLIED', 'ARCHIVED'] as const
export const TrackingStatusSchema = z.enum(TRACKING_STATUS)

/** A job's stable key: its `id` changes if the row expires and is read again. */
export const TrackedKeySchema = z.object({
	// Not SourceIdSchema: what is saved must still load after a source is retired.
	source: z.string().min(1).max(40),
	external_id: z.string().min(1).max(500)
})

const JobCopySchema = TrackedKeySchema.extend({
	title: z.string().min(1).max(TITLE_MAX),
	company: z.string().min(1).max(COMPANY_MAX),
	url: z
		.url({ protocol: /^https$/ })
		.max(2000)
		// The table's own check is case-sensitive.
		.startsWith('https://')
})

/** A job the reader opened, as the browser keeps it and sends it. */
export const OpenedJobSchema = JobCopySchema.extend({ opened_at: z.iso.datetime({ offset: true }) })

/** A row of tracked_jobs, without its user_id. */
export const TrackedJobSchema = JobCopySchema.extend({
	status: TrackingStatusSchema,
	created_at: z.iso.datetime({ offset: true }),
	updated_at: z.iso.datetime({ offset: true })
})

export type TrackingStatus = z.infer<typeof TrackingStatusSchema>
export type TrackedKey = z.infer<typeof TrackedKeySchema>
export type OpenedJob = z.infer<typeof OpenedJobSchema>
export type TrackedJob = z.infer<typeof TrackedJobSchema>

/** What GET /api/tracking answers. */
export type TrackingResponse = { email: string; jobs: TrackedJob[] }
