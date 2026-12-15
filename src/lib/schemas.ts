import { z } from "zod";
import { SOURCE_IDS } from "@lib/sources";

// Field names are snake_case to match the Supabase columns.

/* ---------- Jobs: scraper → Supabase → /api ---------- */

export const SourceIdSchema = z.enum(SOURCE_IDS);

/** The scraper cuts longer descriptions to this length. */
export const DESCRIPTION_MAX = 20_000;

/** What a source adapter produces. Descriptions are already plain text. */
export const JobInputSchema = z.object({
  source: SourceIdSchema,
  external_id: z.string().min(1),
  title: z.string().trim().min(1),
  company: z.string().trim().min(1),
  location: z.string().nullable(),
  remote: z.boolean(),
  url: z.httpUrl(),
  description: z.string().max(DESCRIPTION_MAX),
  tags: z.array(z.string()),
  salary: z.string().nullable(),
  published_at: z.iso.datetime({ offset: true }),
});

/** A row as /api/jobs reads it. */
export const JobSchema = JobInputSchema.extend({
  id: z.uuid(),
  first_seen_at: z.iso.datetime({ offset: true }),
  last_seen_at: z.iso.datetime({ offset: true }),
});

/** The deepest /api/jobs page: 250 pages of 20 jobs. */
export const MAX_PAGE = 250;

/**
 * /api/jobs search params. A bad value falls back to its default instead of
 * failing, so a hand-edited URL still shows jobs. The client's URL filters use
 * the same shape without `page`.
 */
export const JobsQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  remote: z.stringbool().catch(false),
  source: SourceIdSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1),
});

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
