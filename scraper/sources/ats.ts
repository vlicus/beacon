import type { JobInput } from '@lib/schemas/job'
import { findTechnologies } from '@lib/technologies'
import type { AtsId, BoardJob } from '@scraper/ats/board'
import type { Assessment } from '@scraper/ats/eligible'
import { levelsOf, matchKey } from '@scraper/ats/rules'
import type { ActiveBoard } from '@scraper/ingest'
import { normalizeSalary } from '@scraper/salary'

// The ingest of the company job boards in the `boards` table, the same for the 8 systems: what differs between
// them is already in their reader in scraper/ats/.

/** About how much of the description a company marked excerpt_only shows. */
export const EXCERPT_LENGTH = 500

type JobContext = { ats: AtsId; board: ActiveBoard; job: BoardJob; assessment: Assessment; seenAt: string }

/** An eligible board job in JobInput's shape. */
export function toJobInput(context: JobContext): Omit<JobInput, 'source'> & { source: AtsId } {
	const { ats, board, job, assessment, seenAt } = context
	const company = companyOf(board, job)
	let description = assessment.description
	if (board.excerpt_only) description = excerpt(description)
	const salary = job.salary
	return {
		source: ats,
		external_id: job.id,
		title: job.title,
		company,
		location: locationOf(job),
		countries: assessment.placement.countries,
		provinces: assessment.placement.provinces,
		match_key: matchKey(company, job.title),
		// The system's own link, unchanged.
		url: job.url,
		description,
		tags: [],
		// The whole description, even when only an excerpt is shown.
		technologies: findTechnologies(`${job.title}\n${assessment.description}`),
		levels: levelsOf(job.title),
		work_mode: assessment.workMode,
		...normalizeSalary(salary?.min ?? null, salary?.max ?? null, salary?.currency ?? null, salary?.period ?? null),
		published_at: job.publishedAt ?? seenAt
	}
}

/** The name in the table, then the one the API gives, then the slug: Ashby, Lever and BambooHR give none. */
function companyOf(board: ActiveBoard, job: BoardJob) {
	const names = [board.company, job.company, slugName(board.slug)]
	return names.map(name => name?.trim() ?? '').find(name => name !== '') ?? board.slug
}

/** "knowmad-mood" → "Knowmad Mood". */
function slugName(slug: string) {
	return slug
		.split(/[-_]+/)
		.filter(word => word !== '')
		.map(word => word[0].toUpperCase() + word.slice(1))
		.join(' ')
}

/** The place texts, each once, joined like Himalayas' countries. Null when the job only names a country code. */
function locationOf(job: BoardJob) {
	const texts = new Set(job.places.map(place => place.text.trim()).filter(text => text !== ''))
	return [...texts].join('; ') || null
}

/** The start of a description, cut at the last space before EXCERPT_LENGTH. */
export function excerpt(text: string) {
	if (text.length <= EXCERPT_LENGTH) return text
	const start = text.slice(0, EXCERPT_LENGTH).replace(/\s+\S*$/, '')
	// slice() can split an emoji, and Postgres rejects a whole batch over a lone surrogate.
	return `${start}…`.toWellFormed()
}
