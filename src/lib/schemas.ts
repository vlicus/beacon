import { z } from "zod";
import { SOURCE_IDS } from "@lib/sources";
import { TECH_IDS, TechIdSchema } from "@lib/technologies";

// Field names are snake_case to match the Supabase columns. Enum values are UPPERCASE.

/* ---------- Jobs: scraper → Supabase → /api ---------- */

export const SourceIdSchema = z.enum(SOURCE_IDS);

/** UNKNOWN when the source doesn't say; the card then shows no work-mode badge. */
export const WorkModeSchema = z.enum(["REMOTE", "HYBRID", "ONSITE", "UNKNOWN"]);

/** In seniority order: filters and badges list levels this way. */
export const LEVELS = ["JUNIOR", "MID", "SENIOR", "LEAD"] as const;
export const LevelSchema = z.enum(LEVELS);

/** The scraper cuts longer descriptions to this length. */
export const DESCRIPTION_MAX = 20_000;

/** Postgres `integer`, the salary columns' type: a larger amount fails its whole upsert batch. */
export const PG_INT_MAX = 2_147_483_647;

const yearlyAmount = z.number().int().positive().max(PG_INT_MAX).nullable();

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
  salary_currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
  /** The top of the range in EUR per year, only for the salary filter. */
  salary_eur: yearlyAmount,
  published_at: z.iso.datetime({ offset: true }),
});

/** A row as /api/jobs reads it. */
export const JobSchema = JobInputSchema.extend({
  // Lenient on purpose: a technology dropped from the dictionary must not break /api/jobs before the
  // next ingest rewrites the rows.
  technologies: z.array(z.string()),
  id: z.uuid(),
  first_seen_at: z.iso.datetime({ offset: true }),
  last_seen_at: z.iso.datetime({ offset: true }),
});

/** The deepest /api/jobs page: 250 pages of 20 jobs. */
export const MAX_PAGE = 250;

export const SinceSchema = z.enum(["DAY", "WEEK", "MONTH"]);
export const SINCE_DAYS: Record<z.infer<typeof SinceSchema>, number> = { DAY: 1, WEEK: 7, MONTH: 30 };

/**
 * A comma-separated URL list, as people and AIs write it: trimmed, case fixed, unknown and repeated
 * values dropped, in `allowed` order (so the same filters always make the same URL).
 */
function csvList<const T extends string>(allowed: readonly T[], fixCase: (value: string) => string) {
  return z
    .string()
    .transform((value) => {
      const wanted = new Set(value.split(",").map((item) => fixCase(item.trim())));
      return allowed.filter((item) => wanted.has(item));
    })
    .catch([]);
}

/**
 * /api/jobs search params. A bad value falls back to its default instead of
 * failing, so a hand-edited URL, or one an AI wrote, still shows jobs. The
 * client's URL filters use the same shape without `page`.
 */
export const JobsQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  tech: csvList([...TECH_IDS].sort(), (value) => value.toLowerCase()),
  level: csvList(LEVELS, (value) => value.toUpperCase()),
  since: z
    .string()
    .transform((value) => value.toUpperCase())
    .pipe(SinceSchema)
    .optional()
    .catch(undefined),
  /** At least this many EUR a year. */
  salary: z.coerce.number().int().min(1).max(1_000_000).optional().catch(undefined),
  source: SourceIdSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1),
});

/** A URL's search params as JobsQuerySchema reads them: a list may also repeat its key (tech=a&tech=b). */
export function paramsToQuery(params: URLSearchParams) {
  return {
    ...Object.fromEntries(params),
    tech: params.getAll("tech").join(","),
    level: params.getAll("level").join(","),
  };
}

/**
 * Search params as a query string whose lists keep their commas, as people and AIs write them: a query
 * needs no escaping for ",", and a typed "%" is already "%25", so every "%2C" here was a comma.
 */
export function toQueryString(params: URLSearchParams) {
  return params.toString().replaceAll("%2C", ",");
}

export const ScraperLogSchema = z.object({
  id: z.number().int(),
  source: SourceIdSchema,
  started_at: z.iso.datetime({ offset: true }),
  duration_ms: z.number().int().nonnegative(),
  status: z.enum(["success", "error"]),
  jobs_found: z.number().int().nonnegative(),
  jobs_upserted: z.number().int().nonnegative(),
  jobs_invalid: z.number().int().nonnegative(),
  error: z.string().nullable(),
});

export const JobsPageSchema = z.object({
  jobs: z.array(JobSchema),
  page: z.number().int(),
  has_more: z.boolean(),
  took_ms: z.number(),
});

/** The latest run of each source; a source that never ran is absent. */
export const SourcesResponseSchema = z.object({
  runs: z.array(ScraperLogSchema),
});

/* ---------- Local data (localStorage) ---------- */

export const ApplicationStatusSchema = z.enum(["pending", "applied", "interview", "discarded"]);

/** A tracked job keeps its own copy of the job, because rows expire from the DB. */
export const TrackedJobSchema = z.object({
  /** `${source}:${external_id}`: stays the same if the row is deleted and ingested again. */
  key: z.string().min(1),
  title: z.string(),
  company: z.string(),
  url: z.httpUrl(),
  // A plain string, not SourceIdSchema: saved jobs must still load after a source is retired.
  source: z.string(),
  status: ApplicationStatusSchema,
  updated_at: z.iso.datetime(),
});

export const AiProviderSchema = z.enum(["anthropic", "openai", "google"]);

/** The API key encrypted with the user's password. v1: PBKDF2-SHA256, 600k iterations, AES-GCM-256. */
export const KeyVaultSchema = z.object({
  v: z.literal(1),
  salt: z.base64(),
  iv: z.base64(),
  ct: z.base64(),
});

export const CvSchema = z.object({
  text: z.string().min(50).max(30_000),
  file_name: z.string().optional(),
  updated_at: z.iso.datetime(),
});

const shortList = z.array(z.string()).max(5);

/** The model's output. Kept flat so all three providers accept it as a structured-output schema. */
export const CvAnalysisSchema = z.object({
  score: z.number().int().min(0).max(100),
  verdict: z.enum(["strong", "possible", "weak"]),
  summary: z.string(),
  strengths: shortList,
  gaps: shortList,
  missing_keywords: shortList,
  cv_suggestions: shortList,
});

/** Token counts the provider reported for one call. */
export const TokenUsageSchema = z.object({
  input_tokens: z.number().int().nonnegative(),
  output_tokens: z.number().int().nonnegative(),
  cached_input_tokens: z.number().int().nonnegative().optional(),
});

export const AnalysisCacheEntrySchema = z.object({
  cv_hash: z.string(),
  locale: z.string(),
  provider: AiProviderSchema,
  model: z.string(),
  created_at: z.iso.datetime(),
  usage: TokenUsageSchema,
  analysis: CvAnalysisSchema,
});

export const UsageTotalsSchema = z.object({
  input_tokens: z.number().int().nonnegative(),
  output_tokens: z.number().int().nonnegative(),
  analyses: z.number().int().nonnegative(),
  since: z.iso.datetime(),
});

export type JobInput = z.infer<typeof JobInputSchema>;
export type Job = z.infer<typeof JobSchema>;
export type JobsQuery = z.infer<typeof JobsQuerySchema>;
export type ScraperLog = z.infer<typeof ScraperLogSchema>;
export type JobsPage = z.infer<typeof JobsPageSchema>;
export type SourcesResponse = z.infer<typeof SourcesResponseSchema>;
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;
export type TrackedJob = z.infer<typeof TrackedJobSchema>;
export type AiProvider = z.infer<typeof AiProviderSchema>;
export type KeyVault = z.infer<typeof KeyVaultSchema>;
export type Cv = z.infer<typeof CvSchema>;
export type CvAnalysis = z.infer<typeof CvAnalysisSchema>;
export type TokenUsage = z.infer<typeof TokenUsageSchema>;
export type AnalysisCacheEntry = z.infer<typeof AnalysisCacheEntrySchema>;
export type UsageTotals = z.infer<typeof UsageTotalsSchema>;
