import assert from "node:assert/strict";
import { test } from "node:test";
import { filtersToParams, JobFiltersSchema } from "@lib/api";
import { JobsQuerySchema } from "@lib/schemas";

test("JobsQuerySchema tidies lists written by hand or by an AI and drops what it doesn't know", () => {
  const query = JobsQuerySchema.parse({
    tech: " React, typescript ,vue3x,react",
    level: "senior,lead,boss",
    since: "week",
    salary: "50000",
  });
  assert.deepEqual(query.tech, ["react", "typescript"]);
  assert.deepEqual(query.level, ["SENIOR", "LEAD"]);
  assert.equal(query.since, "WEEK");
  assert.equal(query.salary, 50000);
});

test("JobsQuerySchema ignores retired and invalid params", () => {
  const query = JobsQuerySchema.parse({ remote: "1", source: "remotive", salary: "abc", since: "year" });
  assert.equal("remote" in query, false);
  assert.equal(query.source, undefined);
  assert.equal(query.salary, undefined);
  assert.equal(query.since, undefined);
  assert.deepEqual(query.tech, []);
  assert.deepEqual(query.level, []);
  assert.equal(JobsQuerySchema.parse({ salary: "0" }).salary, undefined);
});

test("filtersToParams writes the same filters as the same URL", () => {
  const filters = JobFiltersSchema.parse({ tech: "typescript,react", level: "LEAD,SENIOR", since: "WEEK", salary: "50000" });
  assert.equal(
    filtersToParams(filters).toString(),
    "tech=react%2Ctypescript&level=SENIOR%2CLEAD&since=WEEK&salary=50000",
  );
});
