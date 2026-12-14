import { z } from "zod";
import { getJson, toText, type Source } from "../ingest";

const API_URL = "https://www.arbeitnow.com/api/job-board-api";
// 300 jobs a page, newest first: three pages cover about a week.
const MAX_PAGES = 3;

const ArbeitnowJobSchema = z.object({
  slug: z.string(),
  company_name: z.string(),
  title: z.string(),
  description: z.string().catch(""),
  remote: z.boolean().catch(false),
  url: z.string(),
  tags: z.array(z.string()).catch([]),
  location: z.string().catch(""),
  created_at: z.number(),
});

// A job that doesn't parse becomes null, which the runner counts as invalid.
const PageSchema = z.object({
  data: z.array(ArbeitnowJobSchema.nullable().catch(null)),
  links: z.object({ next: z.string().nullable() }),
});

export function normalize(body: unknown) {
  const page = PageSchema.parse(body);
  return { jobs: page.data.map(toJobInput), next: page.links.next };
}

function toJobInput(job: z.infer<typeof ArbeitnowJobSchema> | null) {
  if (!job) return null;
  return {
    source: "arbeitnow",
    external_id: job.slug,
    title: job.title,
    company: job.company_name,
    location: job.location || null,
    remote: job.remote,
    url: job.url,
    description: toText(job.description),
    tags: job.tags,
    salary: null,
    // Unix seconds. toJSON() returns null for a bad date instead of throwing.
    published_at: new Date(job.created_at * 1000).toJSON(),
  };
}

export const arbeitnow: Source = {
  id: "arbeitnow",
  async fetchJobs() {
    const jobs: unknown[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { jobs: pageJobs, next } = normalize(await getJson(`${API_URL}?page=${page}`));
      jobs.push(...pageJobs);
      if (!next) break;
    }
    return jobs;
  },
};
