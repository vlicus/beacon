import { setTimeout as sleep } from 'node:timers/promises'
import { ATS_IDS, createBoardClient, type AtsId } from '@scraper/ats/board'
import {
	discoverSystem,
	dropsToWrite,
	planBoards,
	readAllBoards,
	rowsToWrite,
	systemEmpty,
	systemFailed,
	weeklyOrder,
	type BoardResult,
	type BoardRow,
	type BoardWrite,
	type PlannedBoard
} from '@scraper/ats/discover'
import { READERS } from '@scraper/ats/index'
import { parseBoardsCsv, STORESIGNAL_CSV_URL } from '@scraper/ats/storesignal'
import { createDb, type Db } from '@scraper/db'
import { readSupabaseEnv } from '@scraper/runtime'

// `pnpm discover`: the weekly pass over StoreSignal's list of company job boards. GitHub Actions runs it on
// Mondays, started by Supabase pg_cron; locally it reads .env. It counts each company's eligible jobs and keeps
// the companies that have some in the boards table, for the ingest to read.
//
//   --dry-run   reads neither the table nor writes it; prints each system's 10 companies with most eligible jobs
//   --limit=N   only the first N companies of each system
//   --ats=a,b   only those systems

// One limit for every system: Workable, the slowest, needs about 6 s a company.
const TIME_LIMIT_MS = 4 * 60 * 60 * 1000
// Rows are saved every 50 companies, so a crash loses little.
const SAVE_EVERY = 50
const TOP = 10

function argValue(name: string) {
	return process.argv.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1]
}

const dryRun = process.argv.includes('--dry-run')
const limit = Number(argValue('limit') ?? Infinity)
const only = argValue('ats')?.split(',')

type SystemRun = { ats: AtsId; planned: number; results: BoardResult[]; minutes: number }

async function readTable(db: Db) {
	return readAllBoards(async (from, to) => {
		// Ordered by the key, so the pages neither skip nor repeat a row.
		const { data, error } = await db.from('boards').select('ats, slug, company, excluded').order('ats').order('slug').range(from, to)
		if (error) throw new Error(`boards read failed: ${error.message}`)
		return data as BoardRow[]
	})
}

async function runSystem(ats: AtsId, boards: PlannedBoard[], deadline: number, db: Db | null): Promise<SystemRun> {
	const startedAt = Date.now()
	const unsaved: BoardResult[] = []
	const upsert = async (rows: BoardWrite[]) => {
		if (!db || rows.length === 0) return
		// Only these columns are sent, so excluded and excerpt_only keep their values.
		const { error } = await db.from('boards').upsert(rows, { onConflict: 'ats,slug' })
		if (error) throw new Error(`${ats}: boards upsert failed: ${error.message}`)
	}
	const save = () => upsert(rowsToWrite(unsaved.splice(0), new Date().toISOString()))
	const { results } = await discoverSystem(boards, {
		reader: READERS[ats],
		client: createBoardClient({ fetch, sleep }),
		now: Date.now,
		deadline,
		onResult: async result => {
			unsaved.push(result)
			if (unsaved.length >= SAVE_EVERY) await save()
		}
	})
	await save()
	// The drops to 0 wait until the whole system is read: see dropsToWrite.
	await upsert(dropsToWrite(results, new Date().toISOString()))
	return { ats, planned: boards.length, results, minutes: (Date.now() - startedAt) / 60_000 }
}

function report({ ats, planned, results, minutes }: SystemRun) {
	const count = (outcome: BoardResult['outcome']) => results.filter(result => result.outcome === outcome).length
	const withJobs = results.filter(result => result.eligibleJobs > 0)
	const eligibleJobs = withJobs.reduce((sum, result) => sum + result.eligibleJobs, 0)
	console.log(
		`${ats}: ${count('read')} read, ${count('not-found')} not found, ${count('failed')} failed, ${planned - results.length} unread (time limit), ` +
			`${withJobs.length} boards with eligible jobs, ${eligibleJobs} eligible jobs, ${minutes.toFixed(1)} min`
	)
	for (const result of results) {
		if (result.error) console.error(`  ${ats}/${result.board.slug} failed: ${result.error}`)
	}
	if (!dryRun) return
	const top = withJobs.sort((a, b) => b.eligibleJobs - a.eligibleJobs).slice(0, TOP)
	for (const result of top) console.log(`  ${result.board.slug} (${result.company ?? 'no name'}): ${result.eligibleJobs}`)
}

async function main() {
	const deadline = Date.now() + TIME_LIMIT_MS
	let db: Db | null = null
	if (!dryRun) db = createDb(readSupabaseEnv())

	const csv = await createBoardClient({ fetch, sleep }).get(STORESIGNAL_CSV_URL)
	const listed = parseBoardsCsv(csv.text)
	let table: BoardRow[] = []
	if (db) table = await readTable(db)
	const plan = planBoards(listed, table)
	console.log(`${listed.length} boards listed, ${table.length} in the table`)

	const systems = ATS_IDS.filter(ats => !only || only.includes(ats))
	// --limit keeps the first companies of the list, whatever the week's order.
	const boardsOf = (ats: AtsId) => weeklyOrder((plan.get(ats) ?? []).slice(0, limit), Date.now())
	const runs = await Promise.allSettled(systems.map(ats => runSystem(ats, boardsOf(ats), deadline, db)))

	let failed = false
	runs.forEach((run, index) => {
		if (run.status === 'rejected') {
			console.error(`${systems[index]}: ${run.reason}`)
			failed = true
			return
		}
		report(run.value)
		if (systemFailed(run.value.results)) {
			console.error(`${run.value.ats}: more than 20 % of its boards failed`)
			failed = true
		}
		if (systemEmpty(run.value.results)) {
			console.error(`${run.value.ats}: no board had eligible jobs, so none was set to 0`)
			failed = true
		}
	})
	// Exit code 1 turns the Actions run red.
	if (failed) process.exitCode = 1
}

main().catch(error => {
	console.error(error)
	process.exitCode = 1
})
