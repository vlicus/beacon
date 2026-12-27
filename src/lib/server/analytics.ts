import { z } from 'zod'
import { REF_PATH } from '@lib/visits'

// Beacon's visits, read from Vercel Web Analytics for the owner's panel. The free plan keeps one month.

const API = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate'
const PROJECT = { projectId: 'beacon', slug: 'samuel-cobas-projects' }
const TIMEOUT_MS = 8000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/** The day of the LinkedIn post. Vercel cuts the days in UTC, so it starts at 1:00 in Madrid. */
const POST_DAY = Date.parse('2026-12-28T00:00:00Z')

export const PERIODS = ['24h', '7d', '30d', 'post'] as const
export type Period = (typeof PERIODS)[number]

export type Row = { name: string; visitors: number }
type Moment = { at: string; visitors: number; pageviews: number }
export type Report = {
	visitors: number
	pageviews: number
	unit: 'hour' | 'day'
	timeline: Moment[]
	countries: Row[]
	/** The web or app a visit came from; '' when it did not say. */
	sources: Row[]
	/** The names of the shared links, ?ref=. */
	refs: Row[]
}

/** The token expired, was revoked or can't read this project. */
export class TokenError extends Error {}

const AnswerSchema = z.object({
	data: z.array(
		z.object({
			visitors: z.number(),
			pageviews: z.number(),
			timestamp: z.string().default(''),
			country: z.string().default(''),
			referrerHostname: z.string().default(''),
			requestPath: z.string().default('')
		})
	)
})

/** One place under several names: its website, its short links and its apps. */
const SOURCES: [label: string, hostname: RegExp][] = [
	['LinkedIn', /^(?:.+\.)?linkedin\.com$|^lnkd\.in$|^com\.linkedin\./],
	['Google', /^(?:www\.)?google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/]
]

const sourceName = (hostname: string) => SOURCES.find(([, pattern]) => pattern.test(hostname))?.[0] ?? hostname

export function toPeriod(value: unknown): Period {
	return PERIODS.find(period => period === value) ?? '7d'
}

/** Whole buckets of Vercel's, which cuts the days in UTC: the last 24 hours, the last days with today, or since the post. */
function startOf(period: Period, now: number) {
	if (period === '24h') return Math.floor(now / HOUR_MS) * HOUR_MS - 23 * HOUR_MS
	let days = 7
	if (period !== '7d') days = 30
	const start = Math.floor(now / DAY_MS) * DAY_MS - (days - 1) * DAY_MS
	// shortcut: Vercel keeps one month, so from 27 January this is the same as 30 days; upgrade with the monthly summaries.
	if (period === 'post') return Math.max(start, POST_DAY)
	return start
}

/** Rows with the same name added up, from most to fewest visitors. */
function toRows(rows: Row[]) {
	const totals = new Map<string, number>()
	for (const { name, visitors } of rows) totals.set(name, (totals.get(name) ?? 0) + visitors)
	return [...totals]
		.map(([name, visitors]) => ({ name, visitors }))
		.filter(row => row.visitors > 0)
		.sort((a, b) => b.visitors - a.visitors)
}

type Options = { fetch?: typeof globalThis.fetch; now?: number }

/** Throws rather than show zeros when Vercel does not answer. */
export async function readReport(token: string, period: Period, options: Options = {}): Promise<Report> {
	const { fetch = globalThis.fetch, now = Date.now() } = options
	const start = startOf(period, now)
	// Before the day of the post there is nothing to ask for.
	if (start > now) return { visitors: 0, pageviews: 0, unit: 'day', timeline: [], countries: [], sources: [], refs: [] }
	const range = { since: new Date(start).toISOString(), until: new Date(now).toISOString() }

	async function visitsBy(by: string, extra: Record<string, string> = {}) {
		const query = new URLSearchParams({ ...PROJECT, ...range, by, limit: '100', ...extra })
		const response = await fetch(`${API}?${query}`, {
			headers: { Authorization: `Bearer ${token}` },
			cache: 'no-store',
			signal: AbortSignal.timeout(TIMEOUT_MS)
		})
		if (response.status === 401 || response.status === 403) throw new TokenError(`Vercel Analytics answered ${response.status}`)
		if (!response.ok) throw new Error(`Vercel Analytics answered ${response.status}`)
		return AnswerSchema.parse(await response.json()).data
	}

	let unit: Report['unit'] = 'day'
	if (period === '24h') unit = 'hour'

	const [total, timeline, countries, sources, refs] = await Promise.all([
		// Every visit is of production, so this is one row with the total. The API's own count skips the current day.
		visitsBy('environment'),
		visitsBy(unit),
		visitsBy('country'),
		visitsBy('referrerHostname'),
		visitsBy('requestPath', { filter: `startswith(requestPath, '${REF_PATH}')` })
	])

	const visitors = total[0]?.visitors ?? 0
	// Vercel sends the source with the first page of a visit only, so its row without one also has whoever opened a
	// second page. The unknown are the visitors left over; someone with two sources makes it a little short.
	const known = sources.filter(row => row.referrerHostname !== '').map(({ referrerHostname, visitors }) => ({ name: sourceName(referrerHostname), visitors }))
	const unknown = visitors - known.reduce((sum, row) => sum + row.visitors, 0)

	return {
		visitors,
		pageviews: total[0]?.pageviews ?? 0,
		unit,
		timeline: timeline.map(({ timestamp, visitors, pageviews }) => ({ at: timestamp, visitors, pageviews })),
		countries: toRows(countries.map(({ country, visitors }) => ({ name: country, visitors }))),
		sources: toRows([...known, { name: '', visitors: unknown }]),
		// Past the limit Vercel adds up the rest in a row called Others.
		refs: toRows(refs.filter(row => row.requestPath.startsWith(REF_PATH)).map(({ requestPath, visitors }) => ({ name: requestPath.slice(REF_PATH.length), visitors })))
	}
}
