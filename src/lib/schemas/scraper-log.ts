import { z } from 'zod'
import { SourceIdSchema } from '@lib/schemas/job'

/** One scraper run of one source, as the scraper_logs table stores it. */
export const ScraperLogSchema = z.object({
	id: z.number().int(),
	source: SourceIdSchema,
	started_at: z.iso.datetime({ offset: true }),
	duration_ms: z.number().int().nonnegative(),
	status: z.enum(['success', 'error']),
	jobs_found: z.number().int().nonnegative(),
	jobs_upserted: z.number().int().nonnegative(),
	jobs_invalid: z.number().int().nonnegative(),
	error: z.string().nullable()
})

export type ScraperLog = z.infer<typeof ScraperLogSchema>

/** The latest run of each source; a source that never ran is absent. */
export type SourcesResponse = { runs: ScraperLog[] }
