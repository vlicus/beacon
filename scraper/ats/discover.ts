import { ATS_IDS, BoardNotFoundError, tooManyFailed, type AtsId, type BoardClient, type BoardReader } from '@scraper/ats/board'
import { isEligible } from '@scraper/ats/eligible'
import { isAtsId, type ListedBoard } from '@scraper/ats/storesignal'

// The weekly discovery: read every company of StoreSignal's list and the boards table, count the jobs Beacon
// would list, and keep in the table only the companies that have some (about 800 rows, not the list's 25,000).

/** A row of the boards table. */
export type BoardRow = { ats: string; slug: string; company: string | null; excluded: boolean }
/** A company to read. `known`: it already has a row in the table. */
export type PlannedBoard = { ats: AtsId; slug: string; company: string | null; known: boolean }

/**
 * The companies of each system: the list's, in its order, then the table's that the list lacks (added by hand).
 * Each company once, so an upsert batch never holds a row twice; excluded ones are left out, unread and untouched.
 */
export function planBoards(listed: ListedBoard[], table: BoardRow[]): Map<AtsId, PlannedBoard[]> {
	const rows = new Map<string, BoardRow>()
	for (const row of table) rows.set(`${row.ats}/${row.slug}`, row)

	const plan = new Map<AtsId, PlannedBoard[]>(ATS_IDS.map(ats => [ats, []]))
	const planned = new Set<string>()
	const add = (ats: AtsId, slug: string, company: string | null) => {
		const key = `${ats}/${slug}`
		const row = rows.get(key)
		if (planned.has(key) || row?.excluded) return
		planned.add(key)
		plan.get(ats)?.push({ ats, slug, company: company ?? row?.company ?? null, known: row !== undefined })
	}
	for (const board of listed) add(board.ats, board.slug, board.company)
	for (const row of table) {
		if (isAtsId(row.ats)) add(row.ats, row.slug, row.company)
	}
	return plan
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * A system that hits the time limit never reaches the end of its list if every week starts at the top. Workable
 * does: it turns Beacon away with 429 and reads about 3/4 of its companies in 4 h. So every other week the list is
 * read from the end, and in two weeks every company is read. The ones left unread keep last week's count.
 */
export function weeklyOrder(boards: PlannedBoard[], now: number) {
	const week = Math.floor(now / WEEK_MS)
	if (week % 2 === 1) return boards
	return [...boards].reverse()
}

export type BoardResult = { board: PlannedBoard; outcome: 'read' | 'not-found' | 'failed'; eligibleJobs: number; company: string | null; error?: string }

export type SystemDeps = {
	reader: BoardReader
	client: BoardClient
	now: () => number
	/** The run's time limit: no company is started after it. */
	deadline: number
	/** Called after each company, so the caller can save in batches. */
	onResult: (result: BoardResult) => Promise<void>
}

async function readBoard(board: PlannedBoard, deps: SystemDeps): Promise<BoardResult> {
	try {
		const jobs = await deps.reader.listJobs(board.slug, deps.client, { descriptions: false })
		const eligibleJobs = jobs.filter(isEligible).length
		return { board, outcome: 'read', eligibleJobs, company: board.company ?? jobs[0]?.company ?? null }
	} catch (error) {
		if (error instanceof BoardNotFoundError) return { board, outcome: 'not-found', eligibleJobs: 0, company: board.company }
		return { board, outcome: 'failed', eligibleJobs: 0, company: board.company, error: String(error) }
	}
}

/**
 * Reads one system's companies one by one. A company that fails is a result, never an exception, and the run goes
 * on. At the deadline it stops: the companies left keep their row as it was.
 */
export async function discoverSystem(boards: PlannedBoard[], deps: SystemDeps) {
	const results: BoardResult[] = []
	for (const board of boards) {
		if (deps.now() >= deps.deadline) return { results, stoppedAtDeadline: true }
		const result = await readBoard(board, deps)
		results.push(result)
		await deps.onResult(result)
	}
	return { results, stoppedAtDeadline: false }
}

export type BoardWrite = { ats: AtsId; slug: string; company: string | null; eligible_jobs: number; checked_at: string }

function toWrite({ board, company, eligibleJobs }: BoardResult, checkedAt: string): BoardWrite {
	return { ats: board.ats, slug: board.slug, company, eligible_jobs: eligibleJobs, checked_at: checkedAt }
}

/** The rows to upsert as the companies are read: those with eligible jobs. */
export function rowsToWrite(results: BoardResult[], checkedAt: string): BoardWrite[] {
	return results.filter(result => result.eligibleJobs > 0).map(result => toWrite(result, checkedAt))
}

/**
 * Every company read gave no eligible jobs. That is no real week: it is what a system looks like when its API
 * changes, with every board gone (404) or a list that no longer parses.
 */
export function systemEmpty(results: BoardResult[]) {
	return results.length > 0 && results.every(result => result.eligibleJobs === 0)
}

/**
 * The rows to upsert once a system is read: the companies already in the table that drop to 0, so the ingest
 * stops reading them. None if the system came back empty, or the ingest would read none of its companies and the
 * cleanup would delete all its jobs. A failed read is never written: the row keeps last week's count.
 */
export function dropsToWrite(results: BoardResult[], checkedAt: string): BoardWrite[] {
	if (systemEmpty(results)) return []
	return results
		.filter(result => result.outcome !== 'failed' && result.eligibleJobs === 0 && result.board.known)
		.map(result => toWrite(result, checkedAt))
}

/** Too many of the companies read failed: see tooManyFailed. */
export function systemFailed(results: BoardResult[]) {
	const failed = results.filter(result => result.outcome === 'failed').length
	return tooManyFailed(failed, results.length)
}

const TABLE_PAGE = 1000

/** Every row of the boards table. PostgREST answers at most 1,000 rows, so it reads page by page until a short one. */
export async function readAllBoards<T>(fetchPage: (from: number, to: number) => Promise<T[]>): Promise<T[]> {
	const rows: T[] = []
	for (let from = 0; ; from += TABLE_PAGE) {
		const page = await fetchPage(from, from + TABLE_PAGE - 1)
		rows.push(...page)
		if (page.length < TABLE_PAGE) return rows
	}
}
