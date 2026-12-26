import { writeFileSync } from 'node:fs'
import type { JobInput } from '@lib/schemas/job'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { readAllBoards } from '@scraper/ats/discover'
import { createDb } from '@scraper/db'
import { PartialFetchError, prepare, readQuick, sourcesToClean, type ActiveBoard, type Source, type SourceContext } from '@scraper/ingest'
import { readRuntime } from '@scraper/runtime'
import { sources } from '@scraper/sources'

// `pnpm ingest`: GitHub Actions runs it twice a day, started by Supabase pg_cron; locally it reads .env. It reads
// Himalayas and the company job boards in the boards table, every source at once, each at its own pace.
//
//   --dry-run          reads the boards and the sources and checks the jobs, but writes nothing; prints each source's counts
//   --dry-run=<file>   the same, and writes the valid jobs to <file> as JSON Lines, to read them by hand
//   --quick=<source>   reads and saves only that source, and of Himalayas only Spain, to try a fix in minutes. It
//                      deletes nothing, since it does not see every job, and leaves no log, since the site shows the
//                      last one's counts. Works with --dry-run

// Each batch is one call to save_jobs, which has 60 s.
const SAVE_BATCH = 250
// Each run reads every job of each source, so a closed job stops being seen. Only the sources whose run went well
// clean up.
const KEEP_DAYS = 2

const dryRunArg = process.argv.find(arg => arg === '--dry-run' || arg.startsWith('--dry-run='))
const dryRun = dryRunArg !== undefined
let dryRunFile: string | undefined
if (dryRunArg?.startsWith('--dry-run=')) dryRunFile = dryRunArg.slice('--dry-run='.length)

const quickSource = readQuick(process.argv)

// A missing or wrong variable fails here, by name, before any request.
const runtime = readRuntime()
const db = createDb(runtime)

type Outcome = { log: Omit<ScraperLog, 'id'>; jobs: JobInput[] }

/** The companies the ATS sources read: those with eligible jobs at the last discovery, and not excluded. */
function readActiveBoards() {
	return readAllBoards(async (from, to) => {
		// Ordered by the key, so the pages neither skip nor repeat a row.
		const { data, error } = await db
			.from('boards')
			.select('ats, slug, company, excerpt_only')
			.gt('eligible_jobs', 0)
			.eq('excluded', false)
			.order('ats')
			.order('slug')
			.range(from, to)
		if (error) throw new Error(`boards read failed: ${error.message}`)
		return data as ActiveBoard[]
	})
}

/** Fetches one source and upserts its valid jobs. It never throws, so a failing source doesn't stop the others. */
async function ingest(source: Source, context: SourceContext, seenAt: string): Promise<Outcome> {
	const startedAt = new Date()
	const log: Outcome['log'] = {
		source: source.id,
		started_at: startedAt.toISOString(),
		duration_ms: 0,
		status: 'success',
		jobs_found: 0,
		jobs_upserted: 0,
		jobs_invalid: 0,
		error: null
	}
	let jobs: JobInput[] = []
	try {
		let items: unknown[]
		let failure: PartialFetchError | undefined
		try {
			items = await source.fetchJobs(context)
		} catch (error) {
			// Jobs read before a failure still refresh their last_seen_at; the run is still logged as failed.
			if (!(error instanceof PartialFetchError)) throw error
			items = error.jobs
			failure = error
		}
		// Both counts go in first: prepare() throws when no job is valid, so then every job found is invalid.
		log.jobs_found = items.length
		log.jobs_invalid = items.length
		const prepared = prepare(items)
		jobs = prepared.jobs
		log.jobs_invalid = prepared.invalid
		if (!dryRun) await save(jobs, seenAt, log)
		if (failure) throw failure
	} catch (error) {
		log.status = 'error'
		log.error = String(error)
	}
	log.duration_ms = Date.now() - startedAt.getTime()
	return { log, jobs }
}

/** save_jobs writes only the new and changed jobs in full; the rest just get their last_seen_at. */
async function save(jobs: JobInput[], seenAt: string, log: Outcome['log']) {
	for (let i = 0; i < jobs.length; i += SAVE_BATCH) {
		const batch = jobs.slice(i, i + SAVE_BATCH)
		const { error } = await db.rpc('save_jobs', { batch, seen_at: seenAt })
		if (error) throw new Error(`save_jobs failed: ${error.message}`)
		log.jobs_upserted += batch.length
	}
}

/** Prints a source's run and, unless it is a dry or a quick run, saves its log. False when the run or its log failed. */
async function report({ log, jobs }: Outcome) {
	console.log(
		`${log.source}: ${log.status}, ${log.jobs_found} found, ${jobs.length} valid, ${log.jobs_invalid} invalid, ${log.jobs_upserted} upserted, ${log.duration_ms} ms`
	)
	if (log.error) console.error(`${log.source}: ${log.error}`)
	if (dryRun || quickSource) return !log.error
	const { error } = await db.from('scraper_logs').insert(log)
	if (error) console.error(`${log.source}: scraper_logs insert failed: ${error.message}`)
	return !log.error && !error
}

/** Deletes, for each source whose run went well, the jobs it has not seen in KEEP_DAYS. False when the delete failed. */
async function cleanUp(logs: Outcome['log'][]) {
	const toClean = sourcesToClean(logs)
	const skipped = logs.map(log => log.source).filter(source => !toClean.includes(source))
	if (skipped.length > 0) console.error(`cleanup skipped for ${skipped.join(', ')}: the run failed`)
	if (toClean.length === 0) return true

	const cutoff = new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000).toISOString()
	const { error, count } = await db.from('jobs').delete({ count: 'exact' }).in('source', toClean).lt('last_seen_at', cutoff)
	if (error) {
		console.error(`cleanup failed: ${error.message}`)
		return false
	}
	console.log(`cleanup of ${toClean.join(', ')}: deleted ${count} jobs not seen since ${cutoff}`)
	return true
}

async function main() {
	const seenAt = new Date().toISOString()
	// Before any source, and a failure stops the run: with no boards, every ATS source would end well with no
	// jobs, and its cleanup would delete them all two days later.
	const boards = await readActiveBoards()
	console.log(`boards: ${boards.length} active company boards`)

	let selected: Source[] = Object.values(sources)
	if (quickSource) selected = [sources[quickSource]]

	let failed = false
	const outcomes = await Promise.all(
		selected.map(async source => {
			const outcome = await ingest(source, { runtime, boards, quick: quickSource !== undefined }, seenAt)
			if (!(await report(outcome))) failed = true
			return outcome
		})
	)

	if (dryRun) {
		if (dryRunFile) {
			const valid = outcomes.flatMap(outcome => outcome.jobs)
			writeFileSync(dryRunFile, valid.map(job => `${JSON.stringify(job)}\n`).join(''))
			console.log(`wrote ${valid.length} valid jobs to ${dryRunFile}`)
		}
		if (failed) process.exitCode = 1
		return
	}

	if (!quickSource && !(await cleanUp(outcomes.map(outcome => outcome.log)))) failed = true

	// The searches read job_index: until it follows the jobs, the new ones are not listed.
	const { error: indexError } = await db.rpc('refresh_job_index')
	if (indexError) {
		console.error(`refresh_job_index failed: ${indexError.message}`)
		failed = true
	} else {
		console.log('refresh_job_index: done')
	}

	// The word list behind the search's spelling corrections follows the jobs.
	const { error } = await db.rpc('refresh_search_words')
	if (error) {
		console.error(`refresh_search_words failed: ${error.message}`)
		failed = true
	} else {
		console.log('refresh_search_words: done')
	}

	// Exit code 1 turns the Actions run red.
	if (failed) process.exitCode = 1
}

main().catch(error => {
	console.error(error)
	process.exitCode = 1
})
