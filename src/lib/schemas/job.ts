import { z } from 'zod'
import { SOURCE_IDS } from '@lib/sources'
import { TechIdSchema } from '@lib/technologies'

// Field names are snake_case to match the Supabase columns. Enum values are UPPERCASE.

export const SourceIdSchema = z.enum(SOURCE_IDS)

/** UNKNOWN when the source doesn't say; the card then shows no work-mode badge. */
const WorkModeSchema = z.enum(['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'])

/** In seniority order: filters and badges list levels this way. */
export const LEVELS = ['JUNIOR', 'MID', 'SENIOR', 'LEAD'] as const
const LevelSchema = z.enum(LEVELS)

/** The scraper cuts longer descriptions to this length. */
export const DESCRIPTION_MAX = 20_000

/** Postgres `integer`, the salary columns' type: a larger amount fails its whole upsert batch. */
export const PG_INT_MAX = 2_147_483_647

const yearlyAmount = z.number().int().positive().max(PG_INT_MAX).nullable()

/** What a source adapter produces. Descriptions are already plain text. */
export const JobInputSchema = z.object({
	source: SourceIdSchema,
	external_id: z.string().min(1),
	title: z.string().trim().min(1),
	company: z.string().trim().min(1),
	/** Countries the job is open to, joined with "; " (some names hold a comma). Null: anywhere. */
	location: z.string().nullable(),
	url: z.httpUrl(),
	description: z.string().max(DESCRIPTION_MAX),
	/** The source's categories; empty when it gives none. */
	tags: z.array(z.string()),
	technologies: z.array(TechIdSchema),
	levels: z.array(LevelSchema),
	work_mode: WorkModeSchema,
	/** Yearly, in the job's own currency: what the reader sees. */
	salary_min: yearlyAmount,
	salary_max: yearlyAmount,
	salary_currency: z
		.string()
		.regex(/^[A-Z]{3}$/)
		.nullable(),
	/** The top of the range in EUR per year, only for the salary filter. */
	salary_eur: yearlyAmount,
	published_at: z.iso.datetime({ offset: true })
})

/** A row as /api/jobs reads it. */
export const JobSchema = JobInputSchema.extend({
	// Lenient on purpose: a technology dropped from the dictionary must not break /api/jobs before the
	// next ingest rewrites the rows.
	technologies: z.array(z.string()),
	id: z.uuid(),
	first_seen_at: z.iso.datetime({ offset: true }),
	last_seen_at: z.iso.datetime({ offset: true })
})

export type JobInput = z.infer<typeof JobInputSchema>
export type Job = z.infer<typeof JobSchema>
