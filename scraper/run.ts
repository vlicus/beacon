import { createClient } from '@supabase/supabase-js'
import type { ScraperLog } from '@lib/schemas/scraper-log'
import { PartialFetchError, prepare, type Source } from './ingest'
import { runtime } from './runtime'
import { sources } from './sources'

// `pnpm ingest`: GitHub Actions runs it twice a day, started by Supabase pg_cron; locally it reads .env.

const UPSERT_BATCH = 500
// Each run walks the whole feed, so a closed job stops being seen. A failed run skips the cleanup.
const KEEP_DAYS = 2

const { supaUrl, supaSecretKey } = runtime

const db = createClient(supaUrl, supaSecretKey, {
	auth: { persistSession: false, autoRefreshToken: false }
})

/** Fetches one source and upserts its jobs. It never throws, so a failing source doesn't stop the others. */
async function ingest(source: Source, seenAt: string) {
	const startedAt = new Date()
	const log: Omit<ScraperLog, 'id'> = {
		source: source.id,
		started_at: startedAt.toISOString(),
		duration_ms: 0,
		status: 'success',
		jobs_found: 0,
		jobs_upserted: 0,
		jobs_invalid: 0,
		error: null
	}
	try {
		let items: unknown[]
		let failure: PartialFetchError | undefined
		try {
			items = await source.fetchJobs(runtime)
		} catch (error) {
			// Pages read before a failure still refresh their jobs' last_seen_at; the run is still logged as failed.
			if (!(error instanceof PartialFetchError)) throw error
			items = error.jobs
			failure = error
		}
		// Both counts go in first: prepare() throws when no job is valid, so then every job found is invalid.
		log.jobs_found = items.length
		log.jobs_invalid = items.length
		const { jobs, invalid } = prepare(items)
		log.jobs_invalid = invalid
		for (let i = 0; i < jobs.length; i += UPSERT_BATCH) {
			// first_seen_at stays out of the payload, so an update keeps the first sighting.
			const batch = jobs.slice(i, i + UPSERT_BATCH).map(job => ({ ...job, last_seen_at: seenAt }))
			const { error } = await db.from('jobs').upsert(batch, { onConflict: 'source,external_id' })
			if (error) throw new Error(`upsert failed: ${error.message}`)
			log.jobs_upserted += batch.length
		}
		if (failure) throw failure
	} catch (error) {
		log.status = 'error'
		log.error = String(error)
	}
	log.duration_ms = Date.now() - startedAt.getTime()
	return log
}

async function main() {
	const seenAt = new Date().toISOString()
	let failed = false

	for (const source of Object.values(sources)) {
		const log = await ingest(source, seenAt)
		console.log(`${log.source}: ${log.status}, ${log.jobs_found} found, ${log.jobs_upserted} upserted, ${log.jobs_invalid} invalid, ${log.duration_ms} ms`)
		if (log.error) console.error(`${log.source}: ${log.error}`)
		const { error } = await db.from('scraper_logs').insert(log)
		if (error) console.error(`${log.source}: scraper_logs insert failed: ${error.message}`)
		if (log.error || error) failed = true
	}

	// A failed source refreshed few or none of its jobs: after two days without a good run, the cleanup
	// would delete live jobs, all of them if the source failed outright. The next good run cleans up.
	if (failed) {
		console.error('cleanup skipped: a source failed')
	} else {
		const cutoff = new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000).toISOString()
		const { error, count } = await db.from('jobs').delete({ count: 'exact' }).lt('last_seen_at', cutoff)
		if (error) {
			console.error(`cleanup failed: ${error.message}`)
			failed = true
		} else {
			console.log(`cleanup: deleted ${count} jobs not seen since ${cutoff}`)
		}
	}

	// The word list behind the search's spelling corrections (supabase/migrations) follows the jobs.
	const refresh = await db.rpc('refresh_search_words')
	if (refresh.error) {
		console.error(`search words refresh failed: ${refresh.error.message}`)
		failed = true
	} else {
		console.log('search words refreshed')
	}

	// Exit code 1 turns the Actions run red.
	if (failed) process.exitCode = 1
}

main().catch(error => {
	console.error(error)
	process.exitCode = 1
})
