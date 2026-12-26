import { z } from 'zod'
import { PROVINCE_IDS } from '@lib/provinces'
import { SOURCE_IDS } from '@lib/sources'
import { TechIdSchema } from '@lib/technologies'

// Field names are snake_case to match the Supabase columns. Enum values are UPPERCASE.

export const SourceIdSchema = z.enum(SOURCE_IDS)

/** The work modes a filter can pick. */
export const WORK_MODES = ['REMOTE', 'HYBRID', 'ONSITE'] as const

/** UNKNOWN when the source doesn't say; no work-mode filter shows it. */
const WorkModeSchema = z.enum([...WORK_MODES, 'UNKNOWN'])

/** In seniority order: filters and badges list levels this way. */
export const LEVELS = ['JUNIOR', 'MID', 'SENIOR', 'LEAD'] as const
const LevelSchema = z.enum(LEVELS)

const ProvinceIdSchema = z.enum(PROVINCE_IDS)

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
	/** Himalayas: the countries the job is open to; a company board: its places. Joined with "; ". Null: anywhere, or not given. */
	location: z.string().nullable(),
	/** ISO 3166-1 alpha-2 codes. Empty: open worldwide. */
	countries: z.array(z.string().regex(/^[A-Z]{2}$/)),
	provinces: z.array(ProvinceIdSchema),
	/** Company and title, normalized: the rows that share it are one job seen in several places. */
	match_key: z.string().min(1),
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
	/** Null when the source gives no date: save_jobs then uses the day Beacon first saw the job. */
	published_at: z.iso.datetime({ offset: true }).nullable()
})

/** A row as /api/jobs reads it. */
// No match_key: the web does not use it, and rows from before the first ingest with it hold null.
export const JobSchema = JobInputSchema.omit({ match_key: true }).extend({
	// Lenient on purpose: a technology dropped from the dictionary must not break /api/jobs before the
	// next ingest rewrites the rows.
	technologies: z.array(z.string()),
	id: z.uuid(),
	published_at: z.iso.datetime({ offset: true }),
	first_seen_at: z.iso.datetime({ offset: true }),
	last_seen_at: z.iso.datetime({ offset: true })
})

export type JobInput = z.infer<typeof JobInputSchema>
export type Job = z.infer<typeof JobSchema>
