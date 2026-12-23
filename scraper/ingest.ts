import { convert, type HtmlToTextOptions } from 'html-to-text'
import { z } from 'zod'
import { DESCRIPTION_MAX, JobInputSchema, type JobInput } from '@lib/schemas/job'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { SOURCE_IDS, type SourceId } from '@lib/sources'
import type { ScraperRuntime } from '@scraper/runtime'

/** A row of `boards` as the ingest reads it: a company with eligible jobs, not excluded. */
export type ActiveBoard = { ats: string; slug: string; company: string | null; excerpt_only: boolean }

/** What every source gets in a run: the checked environment, for its own API key, the active company boards, and whether it is a quick run. */
export type SourceContext = { runtime: ScraperRuntime; boards: ActiveBoard[]; quick: boolean }

/** A job source. fetchJobs returns jobs in JobInput's shape; the runner validates them. */
export type Source = { id: SourceId; fetchJobs(context: SourceContext): Promise<unknown[]> }

/** The source named by `--quick=<source>`, or undefined for a full run. Throws on a name that is not a source. */
export function readQuick(args: string[]): SourceId | undefined {
	const arg = args.find(arg => arg === '--quick' || arg.startsWith('--quick='))
	if (arg === undefined) return
	const id = SOURCE_IDS.find(id => arg === `--quick=${id}`)
	// Never a full run by mistake: it takes over an hour and a quarter of the Himalayas key's day.
	if (!id) throw new Error(`${arg}: use --quick=<source>, one of ${SOURCE_IDS.join(', ')}`)
	return id
}

/**
 * The sources whose run went well. A failed one refreshed few or none of its jobs: after two days without a good
 * run, its cleanup would delete live jobs, all of them if it failed outright.
 */
export function sourcesToClean(logs: Pick<ScraperLog, 'source' | 'status'>[]): SourceId[] {
	return logs.filter(log => log.status === 'success').map(log => log.source)
}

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
