import { convert, type HtmlToTextOptions } from 'html-to-text'
import { z } from 'zod'
import { DESCRIPTION_MAX, JobInputSchema, type JobInput } from '@lib/schemas/job'
import type { SourceId } from '@lib/sources'
import type { ScraperRuntime } from '@scraper/runtime'

/**
 * A job source. fetchJobs gets the run's checked environment, for the source's own API key, and returns
 * jobs in JobInput's shape; the runner validates them.
 */
export type Source = { id: SourceId; fetchJobs(runtime: ScraperRuntime): Promise<unknown[]> }

/** A row of `boards` as the ingest reads it: a company with eligible jobs, not excluded. */
export type ActiveBoard = { ats: string; slug: string; company: string | null; excerpt_only: boolean }

const TEXT_OPTIONS: HtmlToTextOptions = {
	wordwrap: false,
	selectors: [
		{ selector: 'a', options: { ignoreHref: true } },
		{ selector: 'img', format: 'skip' },
		// html-to-text shouts headings ("JOB DESCRIPTION") by default.
		...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(selector => ({ selector, options: { uppercase: false } }))
	]
}

/** A source that failed partway. The runner still saves `jobs`, those fetched before the failure, and logs the run as failed. */
export class PartialFetchError extends Error {
	jobs: unknown[]

	constructor(jobs: unknown[], cause: unknown) {
		let reason = String(cause)
		if (cause instanceof Error) reason = cause.message
		super(`${reason}; saved the ${jobs.length} jobs fetched before it`, { cause })
		this.jobs = jobs
	}
}

/** Plain text keeps markup out of the database and spends fewer AI tokens. */
export function toText(html: string) {
	const text = convert(html, TEXT_OPTIONS)
	// slice() can split an emoji, and Postgres rejects a whole batch over a lone surrogate.
	return text.slice(0, DESCRIPTION_MAX).toWellFormed()
}

/** Validates an adapter's jobs and keeps one per id: Postgres fails an upsert that touches a row twice. */
export function prepare(items: unknown[]) {
	const jobs = new Map<string, JobInput>()
	let invalid = 0
	let firstError: z.ZodError | undefined
	for (const item of items) {
		const parsed = JobInputSchema.safeParse(item)
		if (!parsed.success) {
			invalid++
			firstError ??= parsed.error
			continue
		}
		jobs.set(`${parsed.data.source}:${parsed.data.external_id}`, parsed.data)
	}
	// A field the API changed fails every job: a green run would let cleanup empty the source in 2 days.
	if (firstError && jobs.size === 0) {
		throw new Error(`all ${invalid} jobs are invalid; the first one: ${z.prettifyError(firstError)}`)
	}
	return { jobs: [...jobs.values()], invalid }
}
