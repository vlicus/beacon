import { convert, type HtmlToTextOptions } from "html-to-text";
import { z } from "zod";
import { DESCRIPTION_MAX, JobInputSchema, type JobInput } from "@lib/schemas";
import type { SourceId } from "@lib/sources";

/** A job source. fetchJobs returns jobs in JobInput's shape; the runner validates them. */
export type Source = { id: SourceId; fetchJobs(): Promise<unknown[]> };

export async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

const TEXT_OPTIONS: HtmlToTextOptions = {
  wordwrap: false,
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "img", format: "skip" },
  ],
};

/** Plain text keeps markup out of the database and spends fewer AI tokens. */
export function toText(html: string) {
  let text = convert(html, TEXT_OPTIONS);
  // Some Arbeitnow descriptions arrive escaped (&lt;p&gt;…): the first pass only decodes them.
  if (/^\s*&lt;[a-z]/i.test(html)) text = convert(text, TEXT_OPTIONS);
  // slice() can split an emoji, and Postgres rejects a whole batch over a lone surrogate.
  return text.slice(0, DESCRIPTION_MAX).toWellFormed();
}

/** Validates an adapter's jobs and keeps one per id: Postgres fails an upsert that touches a row twice. */
export function prepare(items: unknown[]) {
  const jobs = new Map<string, JobInput>();
  let invalid = 0;
  let firstError: z.ZodError | undefined;
  for (const item of items) {
    const parsed = JobInputSchema.safeParse(item);
    if (!parsed.success) {
      invalid++;
      firstError ??= parsed.error;
      continue;
    }
    jobs.set(`${parsed.data.source}:${parsed.data.external_id}`, parsed.data);
  }
  // A field the API changed fails every job: a green run would let cleanup empty the source in 7 days.
  if (firstError && jobs.size === 0) {
    throw new Error(`all ${invalid} jobs are invalid; the first one: ${z.prettifyError(firstError)}`);
  }
  return { jobs: [...jobs.values()], invalid };
}
