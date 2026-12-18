import { z } from 'zod'
import { isoDate, parseJson, type BoardJob, type BoardReader, type BoardSalary, type SalaryPeriod } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// https://github.com/lever/postings-api. One answer holds every posting, with its description.

const WORK_MODES: Record<string, WorkMode> = { remote: 'REMOTE', hybrid: 'HYBRID', onsite: 'ONSITE' }

// A one-time payment has no yearly equivalent, so it gives no salary.
const SALARY_PERIODS: Record<string, SalaryPeriod> = {
	'per-year-salary': 'year',
	'per-month-salary': 'month',
	'per-week-salary': 'week',
	'per-day-wage': 'day',
	'per-hour-wage': 'hour'
}

const PostingSchema = z.object({
	id: z.string(),
	text: z.string(),
	hostedUrl: z.string(),
	categories: z
		.object({ location: z.string().nullable().catch(null), allLocations: z.array(z.string()).catch([]) })
		.catch({ location: null, allLocations: [] }),
	country: z.string().nullable().catch(null),
	workplaceType: z.string().nullable().catch(null),
	description: z.string().catch(''),
	lists: z.array(z.object({ text: z.string().catch(''), content: z.string().catch('') })).catch([]),
	additional: z.string().catch(''),
	salaryRange: z
		.object({ min: z.number().nullable().catch(null), max: z.number().nullable().catch(null), currency: z.string(), interval: z.string() })
		.nullable()
		.catch(null),
	createdAt: z.number().nullable().catch(null)
})

type Posting = z.infer<typeof PostingSchema>

/** Every location, or the main one. Lever's country belongs to the first, so it only goes on a posting with one place. */
function placesOf(posting: Posting): Place[] {
	let texts = posting.categories.allLocations
	if (texts.length === 0 && posting.categories.location) texts = [posting.categories.location]
	if (texts.length === 1) return [{ text: texts[0], countryCode: posting.country }]
	return texts.map(text => ({ text }))
}

function salaryOf(posting: Posting): BoardSalary | null {
	const range = posting.salaryRange
	if (!range) return null
	const period = SALARY_PERIODS[range.interval]
	if (!period) return null
	return { min: range.min, max: range.max, currency: range.currency, period }
}

function toBoardJob(posting: Posting): BoardJob {
	const lists = posting.lists.map(list => `<h3>${list.text}</h3>${list.content}`)
	return {
		id: posting.id,
		title: posting.text,
		url: posting.hostedUrl,
		company: null,
		places: placesOf(posting),
		workMode: WORK_MODES[posting.workplaceType ?? ''] ?? 'UNKNOWN',
		description: [posting.description, ...lists, posting.additional].join(''),
		salary: salaryOf(posting),
		publishedAt: isoDate(posting.createdAt)
	}
}

export const lever: BoardReader = {
	async listJobs(slug, client) {
		const url = `https://api.lever.co/v0/postings/${slug}?mode=json`
		const answer = await client.get(url)
		return parseJson(answer.text, z.array(PostingSchema), url).map(toBoardJob)
	}
}
