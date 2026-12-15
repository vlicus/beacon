import assert from "node:assert/strict";
import { test } from "node:test";
import { DESCRIPTION_MAX, JobInputSchema } from "@lib/schemas";
import arbeitnowPage from "./fixtures/arbeitnow.json";
import remotiveBody from "./fixtures/remotive.json";
import { prepare, toText } from "./ingest";
import { normalize as normalizeArbeitnow } from "./sources/arbeitnow";
import { normalize as normalizeRemotive } from "./sources/remotive";

// The fixtures are real API responses from December 2026, trimmed to three jobs each.
const LEFTOVER_HTML = /<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);/i;

const fixtures = {
  remotive: normalizeRemotive(remotiveBody),
  arbeitnow: normalizeArbeitnow(arbeitnowPage).jobs,
};

for (const [source, jobs] of Object.entries(fixtures)) {
  test(`${source}: every fixture job passes JobInputSchema with a plain-text description`, () => {
    assert.equal(jobs.length, 3);
    for (const job of jobs) {
      const { description } = JobInputSchema.parse(job);
      assert.ok(description.length > 0);
      assert.doesNotMatch(description, LEFTOVER_HTML);
    }
  });
}

test("remotive: a date without a zone is read as UTC, and an empty salary becomes null", () => {
  const job = JobInputSchema.parse(fixtures.remotive[0]);
  assert.equal(job.published_at, "2026-11-25T11:26:35.000Z");
  assert.equal(job.salary, null);
  assert.equal(job.remote, true);
});

test("arbeitnow: created_at is in Unix seconds, and an empty location becomes null", () => {
  const [first, , noLocation] = fixtures.arbeitnow.map((job) => JobInputSchema.parse(job));
  assert.equal(first.published_at, "2026-12-13T00:55:20.000Z");
  assert.equal(noLocation.location, null);
});

test("toText caps a description at the schema limit without splitting an emoji", () => {
  const text = toText(`<p>${"a".repeat(DESCRIPTION_MAX - 1)}😀 and more</p>`);
  assert.equal(text.length, DESCRIPTION_MAX);
  assert.ok(text.isWellFormed());
});

test("prepare drops invalid items and repeated ids", () => {
  const job = fixtures.remotive[0];
  const { jobs, invalid } = prepare([job, { ...job }, null, { ...job, url: "not a url" }]);
  assert.equal(jobs.length, 1);
  assert.equal(invalid, 2);
});

test("prepare fails a source whose jobs are all invalid, and names the first problem", () => {
  const job = fixtures.remotive[0];
  assert.throws(() => prepare([{ ...job, url: "not a url" }, null]), /all 2 jobs are invalid[\s\S]*url/);
  assert.deepEqual(prepare([]), { jobs: [], invalid: 0 });
});
