import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { JobsQuerySchema, MAX_PAGE, type Job, type ScraperLog } from "@lib/schemas";
import { PAGE_SIZE, queryJobs, queryLatestRuns } from "@lib/jobs";

/** A client whose requests never leave the process: it records each URL and JSON body and answers with `rows`. */
function fakeDb(rows: unknown[]) {
  const urls: URL[] = [];
  const bodies: unknown[] = [];
  const db = createClient("https://db.test", "sb_publishable_test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        urls.push(new URL(request.url));
        if (request.body) bodies.push(await request.json());
        return Response.json(rows);
      },
    },
  });
  return { db, urls, bodies };
}

function job(n: number): Job {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    source: "himalayas",
    external_id: String(n),
    title: `Job ${n}`,
    company: "Acme",
    location: null,
    url: `https://himalayas.app/companies/acme/jobs/${n}`,
    description: "",
    tags: [],
    technologies: [],
    levels: [],
    work_mode: "REMOTE",
    salary_min: null,
    salary_max: null,
    salary_currency: null,
    salary_eur: null,
    published_at: "2026-12-14T20:19:45.09646+00:00",
    first_seen_at: "2026-12-14T20:19:45.09646+00:00",
    last_seen_at: "2026-12-14T20:19:45.09646+00:00",
  };
}

const jobs = (count: number) => Array.from({ length: count }, (_, i) => job(i + 1));

test("queryJobs passes every filter to search_jobs and asks for one row more than a page", async () => {
  const { db, urls, bodies } = fakeDb(jobs(PAGE_SIZE + 1));
  const now = new Date("2026-12-15T12:00:00Z");
  const page = await queryJobs(
    db,
    { q: "react dev", tech: ["react", "typescript"], level: ["SENIOR"], since: "WEEK", salary: 50000, source: "himalayas", page: 3 },
    now,
  );

  const [url] = urls;
  assert.equal(url.pathname, "/rest/v1/rpc/search_jobs");
  // The tsvector column is large and not part of JobSchema.
  assert.ok(!url.searchParams.get("select")?.split(",").includes("search"));
  assert.deepEqual(bodies[0], {
    query: "react dev",
    tech_ids: ["react", "typescript"],
    level_ids: ["SENIOR"],
    published_since: "2026-12-08T12:00:00.000Z",
    min_salary_eur: 50000,
    source_id: "himalayas",
    page_offset: 2 * PAGE_SIZE,
    page_limit: PAGE_SIZE + 1,
  });

  assert.equal(page.page, 3);
  assert.equal(page.jobs.length, PAGE_SIZE);
  assert.equal(page.has_more, true);
});

test("queryJobs without filters sends empty ones, and a short page has no more", async () => {
  const { db, bodies } = fakeDb(jobs(PAGE_SIZE));
  const page = await queryJobs(db, JobsQuerySchema.parse({}));

  assert.deepEqual(bodies[0], {
    query: "",
    tech_ids: [],
    level_ids: [],
    published_since: null,
    min_salary_eur: null,
    source_id: null,
    page_offset: 0,
    page_limit: PAGE_SIZE + 1,
  });
  assert.equal(page.jobs.length, PAGE_SIZE);
  assert.equal(page.has_more, false);
});

test("queryJobs reports no more pages at the last page the API accepts", async () => {
  // Asking for page MAX_PAGE + 1 would fall back to page 1, and the list would loop.
  const { db } = fakeDb(jobs(PAGE_SIZE + 1));
  const page = await queryJobs(db, JobsQuerySchema.parse({ page: MAX_PAGE }));
  assert.equal(page.page, MAX_PAGE);
  assert.equal(page.has_more, false);
});

test("queryJobs rejects a row that breaks JobSchema instead of passing it on", async () => {
  const { db } = fakeDb([{ ...job(1), url: "not a url" }]);
  await assert.rejects(queryJobs(db, JobsQuerySchema.parse({})));
});

test("queryLatestRuns keeps the newest run of each known source", async () => {
  const run = (id: number, source: ScraperLog["source"], started_at: string): ScraperLog => ({
    id,
    source,
    started_at,
    duration_ms: 1000,
    status: "success",
    jobs_found: 12,
    jobs_upserted: 12,
    jobs_invalid: 0,
    error: null,
  });
  const { db, urls } = fakeDb([
    run(2, "himalayas", "2026-12-15T06:17:00+00:00"),
    run(1, "himalayas", "2026-12-14T18:17:00+00:00"),
  ]);
  const { runs } = await queryLatestRuns(db);

  assert.deepEqual(
    runs.map((r) => r.id),
    [2],
  );
  const [url] = urls;
  assert.equal(url.pathname, "/rest/v1/scraper_logs");
  assert.equal(url.searchParams.get("source"), "in.(himalayas)");
  assert.equal(url.searchParams.get("order"), "started_at.desc");
});
