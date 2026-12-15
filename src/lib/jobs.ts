import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { SOURCE_IDS } from "@lib/sources";
import {
  JobSchema,
  MAX_PAGE,
  ScraperLogSchema,
  type JobsPage,
  type JobsQuery,
  type ScraperLog,
  type SourcesResponse,
} from "@lib/schemas";

// Reads for /api/jobs and /api/sources. The client comes in as a parameter, so tests can pass a fake one.

export const PAGE_SIZE = 20;

/** For both routes. The CDN keys on the full URL, so each filter and page combination is cached on its own. */
export const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=3600";

// Explicit columns: `search` (a tsvector) is large and not in JobSchema.
const JOB_COLUMNS = Object.keys(JobSchema.shape).join(",");

export async function queryJobs(db: SupabaseClient, { q, remote, source, page }: JobsQuery): Promise<JobsPage> {
  const started = performance.now();
  let request = db.from("jobs").select(JOB_COLUMNS);
  if (q) request = request.textSearch("search", q, { type: "websearch", config: "english" });
  if (remote) request = request.eq("remote", true);
  if (source) request = request.eq("source", source);

  const offset = (page - 1) * PAGE_SIZE;
  // One row past the page tells whether another page exists; id breaks ties so offsets never repeat a job.
  const { data, error } = await request
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + PAGE_SIZE);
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
