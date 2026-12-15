import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { JobsQuerySchema, MAX_PAGE, type Job, type ScraperLog } from "@lib/schemas";
import { PAGE_SIZE, queryJobs, queryLatestRuns } from "@lib/jobs";

/** A client whose requests never leave the process: it records each URL and answers with `rows`. */
function fakeDb(rows: unknown[]) {
  const urls: URL[] = [];
  const db = createClient("https://db.test", "sb_publishable_test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        urls.push(new URL(new Request(input, init).url));
        return Response.json(rows);
      },
    },
  });
  return { db, urls };
}

function job(n: number): Job {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    source: "remotive",
    external_id: String(n),
    title: `Job ${n}`,
    company: "Acme",
    location: null,
    remote: true,
    url: `https://remotive.com/jobs/${n}`,
    description: "",
    tags: [],
    salary: null,
    published_at: "2026-12-14T20:19:45.09646+00:00",
    first_seen_at: "2026-12-14T20:19:45.09646+00:00",
    last_seen_at: "2026-12-14T20:19:45.09646+00:00",
  };
}

const jobs = (count: number) => Array.from({ length: count }, (_, i) => job(i + 1));

test("queryJobs filters and sorts in the database and asks for one row more than a page", async () => {
  const { db, urls } = fakeDb(jobs(PAGE_SIZE + 1));
  const page = await queryJobs(db, { q: "react dev", remote: true, source: "remotive", page: 3 });

  const [url] = urls;
  assert.equal(url.pathname, "/rest/v1/jobs");
  assert.equal(url.searchParams.get("search"), "wfts(english).react dev");
  assert.equal(url.searchParams.get("remote"), "eq.true");
  assert.equal(url.searchParams.get("source"), "eq.remotive");
  assert.equal(url.searchParams.get("order"), "published_at.desc,id.desc");
  assert.equal(url.searchParams.get("offset"), String(2 * PAGE_SIZE));
  assert.equal(url.searchParams.get("limit"), String(PAGE_SIZE + 1));
  // The tsvector column is large and not part of JobSchema.
  assert.ok(!url.searchParams.get("select")?.split(",").includes("search"));

  assert.equal(page.page, 3);
  assert.equal(page.jobs.length, PAGE_SIZE);
  assert.equal(page.has_more, true);
});

test("queryJobs without filters sends none, and a short page has no more", async () => {
  const { db, urls } = fakeDb(jobs(PAGE_SIZE));
  const page = await queryJobs(db, JobsQuerySchema.parse({}));

  const [url] = urls;
  for (const filter of ["search", "remote", "source"]) assert.equal(url.searchParams.get(filter), null);
  assert.equal(url.searchParams.get("offset"), "0");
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
    run(4, "arbeitnow", "2026-12-15T06:00:00+00:00"),
    run(3, "remotive", "2026-12-15T06:00:00+00:00"),
    run(2, "arbeitnow", "2026-12-14T18:00:00+00:00"),
    run(1, "remotive", "2026-12-14T18:00:00+00:00"),
  ]);
  const { runs } = await queryLatestRuns(db);

  assert.deepEqual(
    runs.map((r) => r.id),
    [4, 3],
  );
  const [url] = urls;
  assert.equal(url.pathname, "/rest/v1/scraper_logs");
  assert.equal(url.searchParams.get("source"), "in.(remotive,arbeitnow)");
  assert.equal(url.searchParams.get("order"), "started_at.desc");
});
