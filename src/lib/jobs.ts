import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { SOURCE_IDS } from "@lib/sources";
import {
  JobSchema,
  MAX_PAGE,
  ScraperLogSchema,
  SINCE_DAYS,
  type JobsPage,
  type JobsQuery,
  type ScraperLog,
  type SourcesResponse,
} from "@lib/schemas";

// Reads for /api/jobs and /api/sources. The client comes in as a parameter, so tests can pass a fake one.

export const PAGE_SIZE = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

/** For both routes. The CDN keys on the full URL, so each filter and page combination is cached on its own. */
export const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=3600";

// Explicit columns: `search` (a tsvector) is large and not in JobSchema.
const JOB_COLUMNS = Object.keys(JobSchema.shape).join(",");

/**
 * One page of jobs from the search_jobs function (supabase/migrations), which filters and orders by
 * matching technologies, then newest first. `now` is a parameter so a test can fix the date filter.
 */
export async function queryJobs(
  db: SupabaseClient,
  { q, tech, level, since, salary, source, page }: JobsQuery,
  now = new Date(),
): Promise<JobsPage> {
  const started = performance.now();
  let publishedSince = null;
  if (since) publishedSince = new Date(now.getTime() - SINCE_DAYS[since] * DAY_MS).toISOString();

  // One row past the page tells whether another page exists.
  const { data, error } = await db
    .rpc("search_jobs", {
      query: q,
      tech_ids: tech,
      level_ids: level,
      published_since: publishedSince,
      min_salary_eur: salary ?? null,
      source_id: source ?? null,
      page_offset: (page - 1) * PAGE_SIZE,
      page_limit: PAGE_SIZE + 1,
    })
    .select(JOB_COLUMNS);
  if (error) throw new Error(`jobs query failed: ${error.message}`);

  const rows = z.array(JobSchema).parse(data);
  return {
    jobs: rows.slice(0, PAGE_SIZE),
    page,
    // Past MAX_PAGE the schema falls back to page 1, which would loop the list.
    has_more: rows.length > PAGE_SIZE && page < MAX_PAGE,
    took_ms: Math.round(performance.now() - started),
  };
}

/** The newest run of each source. 50 rows cover about 12 days of two runs a day per source. */
export async function queryLatestRuns(db: SupabaseClient): Promise<SourcesResponse> {
  const { data, error } = await db
    .from("scraper_logs")
    .select("*")
    // A retired source's old rows would fail SourceIdSchema.
    .in("source", SOURCE_IDS)
    .order("started_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`scraper_logs query failed: ${error.message}`);

  const latest = new Map<string, ScraperLog>();
  for (const run of z.array(ScraperLogSchema).parse(data)) {
    if (!latest.has(run.source)) latest.set(run.source, run);
  }
  return { runs: [...latest.values()] };
}
