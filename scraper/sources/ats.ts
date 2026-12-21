import { setTimeout as sleep } from 'node:timers/promises'
import type { JobInput } from '@lib/schemas/job'
import { findTechnologies } from '@lib/technologies'
import { BoardNotFoundError, createBoardClient, tooManyFailed, type AtsId, type BoardClient, type BoardJob, type BoardReader } from '@scraper/ats/board'
import { assessJob, type Assessment } from '@scraper/ats/eligible'
import { READERS } from '@scraper/ats/index'
import { levelsOf, matchKey } from '@scraper/ats/rules'
import { PartialFetchError, type ActiveBoard, type Source } from '@scraper/ingest'
import { normalizeSalary } from '@scraper/salary'

// The ingest of the company job boards in the `boards` table, the same for the 8 systems: what differs between
// them is already in their reader in scraper/ats/.

/** About how much of the description a company marked excerpt_only shows. */
export const EXCERPT_LENGTH = 500

// The boards run alongside Himalayas, which takes just over an hour of ingest.yml's 120 min: 20 min per system ends them well before it.
const TIME_LIMIT_MS = 20 * 60 * 1000

type JobContext = { ats: AtsId; board: ActiveBoard; job: BoardJob; assessment: Assessment; seenAt: string }

/** An eligible board job in JobInput's shape. */
export function toJobInput(context: JobContext): JobInput {
	const { ats, board, job, assessment, seenAt } = context
	const company = companyOf(board, job)
	let description = assessment.description
	if (board.excerpt_only) description = excerpt(description)
	const salary = job.salary
	return {
		source: ats,
		// With the slug: BambooHR numbers each company's jobs on its own, so an id alone can be two jobs.
		external_id: `${board.slug}/${job.id}`,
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

type ReadDeps = {
	ats: AtsId
	reader: BoardReader
	client: BoardClient
	seenAt: string
	/** No board is started after it; the ones left count as failed. */
	deadline: number
}

/**
 * One company's eligible jobs. Throws BoardNotFoundError when its board is gone. On SmartRecruiters and BambooHR
 * only the jobs eligible by the list ask for their detail, one request each.
 */
async function readBoard(board: ActiveBoard, deps: ReadDeps) {
	const { ats, reader, client, seenAt } = deps
	const jobs: JobInput[] = []
	for (const listed of await reader.listJobs(board.slug, client, { descriptions: true })) {
		let job = listed
		let assessment = assessJob(job)
		if (!assessment) continue
		if (reader.describeJob) {
			try {
				job = await reader.describeJob(board.slug, job, client)
			} catch (error) {
				// The job closed between the list and its detail: drop it, and keep the rest of the board.
				if (error instanceof BoardNotFoundError) continue
				throw error
			}
			// Again with the detail: BambooHR's brings the postal code, which can change the place.
			assessment = assessJob(job)
			if (!assessment) continue
		}
		jobs.push(toJobInput({ ats, board, job, assessment, seenAt }))
	}
	return jobs
}

/**
 * Reads the companies one by one, in the order given, and returns their eligible jobs. A board that is gone is not a
 * failure. More than 20 % of the companies failing fails the source, with the jobs already read.
 */
export async function readBoards(boards: ActiveBoard[], deps: ReadDeps): Promise<unknown[]> {
	const jobs: unknown[] = []
	const failures: string[] = []
	for (const board of boards) {
		if (Date.now() >= deps.deadline) {
			failures.push(`${board.slug}: not read before the time limit`)
			continue
		}
		try {
			jobs.push(...(await readBoard(board, deps)))
		} catch (error) {
			if (error instanceof BoardNotFoundError) continue
			failures.push(`${board.slug}: ${String(error)}`)
		}
	}
	if (tooManyFailed(failures.length, boards.length)) {
		throw new PartialFetchError(jobs, new Error(`${failures.length} of ${boards.length} boards failed; the first: ${failures[0]}`))
	}
	// Every board had eligible jobs at the last discovery: none at all means the system's API changed (every board
	// gone, or every list empty), and a green run would let the cleanup delete all its jobs.
	if (boards.length > 0 && jobs.length === 0) throw new Error(`no job from any of the ${boards.length} boards`)
	// A few failing companies don't fail the source: their jobs expire in two days, like any job no longer seen.
	for (const failure of failures) console.warn(`${deps.ats}: ${failure}`)
	return jobs
}

/** One system's source: its companies from the boards table, read with its reader at one request a second. */
export function atsSource(ats: AtsId): Source {
	return {
		id: ats,
		fetchJobs: ({ boards }) =>
			readBoards(
				boards.filter(board => board.ats === ats),
				{
					ats,
					reader: READERS[ats],
					client: createBoardClient({ fetch, sleep }),
					seenAt: new Date().toISOString(),
					deadline: Date.now() + TIME_LIMIT_MS
				}
			)
	}
}
