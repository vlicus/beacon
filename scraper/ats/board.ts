import { z } from 'zod'
import type { Place, WorkMode } from '@scraper/ats/rules'

// What every company job board reader (ATS) shares: the shape of a job, the reader's contract and an HTTP
// client that keeps to one request a second.

/** The systems read. Personio is out: its terms page turns automated readers away (decided 2026-12-18). */
export const ATS_IDS = ['ashby', 'greenhouse', 'smartrecruiters', 'teamtailor', 'workable', 'recruitee', 'lever', 'bamboohr'] as const
export type AtsId = (typeof ATS_IDS)[number]

/** The periods scraper/salary.ts turns into a yearly salary. */
export const SalaryPeriodSchema = z.enum(['year', 'month', 'week', 'day', 'hour'])
export type SalaryPeriod = z.infer<typeof SalaryPeriodSchema>
export type BoardSalary = { min: number | null; max: number | null; currency: string; period: SalaryPeriod }

/** One job, as every reader returns it. */
export type BoardJob = {
	id: string
	title: string
	/** The link to the job, unchanged. */
	url: string
	/** The company name the API gives, if it gives one. */
	company: string | null
	/** One text per place, with city, region, postal code and country; never the street. */
	places: Place[]
	/** What the system's own field says; UNKNOWN when it says nothing. */
	workMode: WorkMode
	/** HTML; null when the list was asked for without descriptions. */
	description: string | null
	salary: BoardSalary | null
	/** ISO date. */
	publishedAt: string | null
}

export type ListOptions = { descriptions: boolean }

/** `url` in the answer is the final one, after redirects. */
export type BoardClient = { get(url: string): Promise<{ text: string; url: string }> }

export type BoardReader = {
	listJobs(slug: string, client: BoardClient, options: ListOptions): Promise<BoardJob[]>
	/** Only on systems whose list leaves out the description (SmartRecruiters, BambooHR): one request per job. */
	describeJob?(slug: string, job: BoardJob, client: BoardClient): Promise<BoardJob>
}

/** More than 20 % of the companies read failed: the system's API changed or turned Beacon away. */
export function tooManyFailed(failed: number, total: number) {
	return failed > total * 0.2
}

/** The company no longer has a board on that system. */
export class BoardNotFoundError extends Error {
	constructor(url: string) {
		super(`${url}: the board no longer exists`)
		this.name = 'BoardNotFoundError'
	}
}

export const USER_AGENT = 'Beacon (+https://beacon-radar-ai.vercel.app/fuentes)'

const HEADERS = { 'User-Agent': USER_AGENT, Accept: 'application/json, application/rss+xml, application/xml, text/xml, */*' }
const GAP_MS = 1000
const TIMEOUT_MS = 30_000
const MAX_RETRIES = 2
const DEFAULT_RETRY_SECONDS = 60
const MAX_RETRY_SECONDS = 300

/** Retry-After in milliseconds: a minute when it is missing or an HTTP date, and never more than five. */
function retryAfterMs(header: string | null) {
	let seconds = Number(header)
	if (!Number.isFinite(seconds) || seconds <= 0) seconds = DEFAULT_RETRY_SECONDS
	return Math.min(seconds, MAX_RETRY_SECONDS) * 1000
}

type ClientDeps = { fetch: typeof fetch; sleep: (ms: number) => Promise<void> }

/**
 * One client per system, used one request at a time: a second between requests, Retry-After on a 429 (two
 * retries at most), and a 404 or 410 as a board that is gone.
 */
export function createBoardClient(deps: ClientDeps): BoardClient {
	let first = true
	return {
		async get(url) {
			if (!first) await deps.sleep(GAP_MS)
			first = false
			for (let retries = 0; ; retries++) {
				const res = await deps.fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) })
				if (res.status === 429 && retries < MAX_RETRIES) {
					await deps.sleep(retryAfterMs(res.headers.get('retry-after')))
					continue
				}
				if (res.status === 404 || res.status === 410) throw new BoardNotFoundError(url)
				if (!res.ok) throw new Error(`${url} answered ${res.status}`)
				// A Response built by hand (in tests) has no url.
				return { text: await res.text(), url: res.url || url }
			}
		}
	}
}

/** The body as JSON in the schema's shape. An HTML page or a body without the expected list is an error, never an empty board. */
export function parseJson<T>(text: string, schema: z.ZodType<T>, url: string): T {
	let body: unknown
	try {
		body = JSON.parse(text)
	} catch {
		throw new Error(`${url} did not answer JSON: ${text.slice(0, 80)}`)
	}
	const parsed = schema.safeParse(body)
	if (!parsed.success) throw new Error(`${url} answered an unexpected shape: ${z.prettifyError(parsed.error)}`)
	return parsed.data
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'", amp: '&' }

/** HTML that an API sends escaped (`&lt;p&gt;`), unescaped once: in a single pass, `&amp;lt;` becomes `&lt;` and stays text. */
export function unescapeHtml(text: string) {
	return text.replace(/&(lt|gt|quot|apos|#39|#x27|amp);/g, (_, name: string) => ENTITIES[name])
}

/** City, region, postal code and country as one place text: without empty parts, and each name once, whatever its case. */
export function joinPlace(parts: (string | null | undefined)[]) {
	const seen = new Set<string>()
	const kept: string[] = []
	for (const part of parts) {
		const text = part?.trim()
		if (!text || seen.has(text.toLowerCase())) continue
		seen.add(text.toLowerCase())
		kept.push(text)
	}
	return kept.join(', ')
}

/** An ISO date, or null when the value is missing or not a date. toJSON() gives null instead of throwing. */
export function isoDate(value: string | number | null | undefined): string | null {
	if (value === null || value === undefined || value === '') return null
	return new Date(value).toJSON()
}
