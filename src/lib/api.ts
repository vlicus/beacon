import type { z } from "zod";
import { JobsQuerySchema, type JobsPage, type SourcesResponse } from "@lib/schemas";

// Browser side of /api. The responses come from our own Route Handlers, which already validated the rows.

/** The list filters kept in the page URL: /api/jobs's query without `page`. */
export const JobFiltersSchema = JobsQuerySchema.omit({ page: true });
export type JobFilters = z.infer<typeof JobFiltersSchema>;

/** The same filters always give the same string, so the page URL stays tidy and the CDN reuses its entries. */
export function filtersToParams({ q, tech, level, since, salary, source }: JobFilters) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (tech.length > 0) params.set("tech", tech.join(","));
  if (level.length > 0) params.set("level", level.join(","));
  if (since) params.set("since", since);
  if (salary) params.set("salary", String(salary));
  if (source) params.set("source", source);
  return params;
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

export function fetchJobsPage(filters: JobFilters, page: number, signal: AbortSignal) {
  const params = filtersToParams(filters);
  params.set("page", String(page));
  return getJson<JobsPage>(`/api/jobs?${params}`, signal);
}

export function fetchSources(signal: AbortSignal) {
  return getJson<SourcesResponse>("/api/sources", signal);
}
