import { z } from "zod";
import { getJson, toText, type Source } from "../ingest";

// Remotive's terms: link back to the job on Remotive, and at most 4 requests a day.
const API_URL = "https://remotive.com/api/remote-jobs";

const RemotiveJobSchema = z.object({
  id: z.number(),
  url: z.string(),
  title: z.string(),
  company_name: z.string(),
  tags: z.array(z.string()).catch([]),
  publication_date: z.string(),
  candidate_required_location: z.string().catch(""),
  salary: z.string().catch(""),
  description: z.string().catch(""),
});

// A job that doesn't parse becomes null, which the runner counts as invalid.
const ResponseSchema = z.object({ jobs: z.array(RemotiveJobSchema.nullable().catch(null)) });

export function normalize(body: unknown) {
  return ResponseSchema.parse(body).jobs.map(toJobInput);
}

function toJobInput(job: z.infer<typeof RemotiveJobSchema> | null) {
  if (!job) return null;
  return {
    source: "remotive",
    external_id: String(job.id),
    title: job.title,
    company: job.company_name,
    location: job.candidate_required_location || null,
    remote: true,
    url: job.url,
    description: toText(job.description),
    tags: job.tags,
    salary: job.salary || null,
    // Remotive dates carry no zone and are UTC. toJSON() returns null for a bad date instead of throwing.
    published_at: new Date(`${job.publication_date}Z`).toJSON(),
  };
}

export const remotive: Source = {
  id: "remotive",
  fetchJobs: async () => normalize(await getJson(API_URL)),
};
