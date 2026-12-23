import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { OpenedJobSchema, TrackedJobSchema, TrackedKeySchema, TrackingStatusSchema, type TrackedJob, type TrackingResponse } from '@lib/schemas/tracking'
import { errorText, forgetSession, PRIVATE, readUser, type CookieStore } from '@lib/server/session'
import { MARKS_MAX } from '@lib/tracking'

// /api/tracking and /api/account. The rows are the reader's own because the database says so (row level security):
// nothing here takes a user id from the request.

const PAGE = 1000
const COLUMNS = Object.keys(TrackedJobSchema.shape).join(',')

const AddSchema = z.object({ jobs: z.array(OpenedJobSchema).min(1).max(MARKS_MAX) })
const StatusSchema = TrackedKeySchema.extend({ status: TrackingStatusSchema })

const done = () => new Response(null, { status: 204, headers: PRIVATE })
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: PRIVATE })

/** Every page: PostgREST gives at most 1000 rows at once. */
async function readAll(db: SupabaseClient): Promise<TrackedJob[]> {
	const jobs: TrackedJob[] = []
	for (let from = 0; ; from += PAGE) {
		const { data, error } = await db
			.from('tracked_jobs')
			.select(COLUMNS)
			.order('source')
			.order('external_id')
			.range(from, from + PAGE - 1)
		if (error) throw error
		jobs.push(...z.array(TrackedJobSchema).parse(data))
		if (data.length < PAGE) return jobs
	}
}

/** `timeoutMs`: only the tests shorten it. */
export async function handleTracking(request: Request, db: SupabaseClient, store: CookieStore, secure: boolean, timeoutMs?: number): Promise<Response> {
	try {
		const user = await readUser(db, timeoutMs)
		if (!user) {
			forgetSession(store, secure)
			return fail(401, 'signed_out')
		}
		if (request.method === 'GET') {
			const answer: TrackingResponse = { email: user.email, jobs: await readAll(db) }
			return Response.json(answer, { headers: PRIVATE })
		}
		return await change(request, db)
	} catch (error) {
		console.error(`${request.method} /api/tracking:`, errorText(error))
		return fail(502, 'upstream')
	}
}

async function change(request: Request, db: SupabaseClient) {
	// Not JSON reads as nothing, which no schema takes.
	const body = await request.json().catch(() => undefined)
	const table = db.from('tracked_jobs')

	if (request.method === 'POST') {
		const { data } = AddSchema.safeParse(body)
		if (!data) return fail(400, 'invalid')
		const now = new Date()
		const rows = data.jobs.map(({ opened_at, ...job }) => {
			// The browser's clock can be ahead.
			const opened = new Date(Math.min(Date.parse(opened_at), now.getTime())).toISOString()
			return { ...job, created_at: opened, updated_at: opened }
		})
		// A job already tracked keeps its status.
		const { error } = await table.upsert(rows, { onConflict: 'user_id,source,external_id', ignoreDuplicates: true })
		if (error?.message.includes('tracked_jobs_limit')) return fail(409, 'limit')
		if (error) throw error
		return done()
	}

	if (request.method === 'PATCH') {
		const { data } = StatusSchema.safeParse(body)
		if (!data) return fail(400, 'invalid')
		const { status, ...key } = data
		const { error } = await table.update({ status, updated_at: new Date().toISOString() }).match(key)
		if (error) throw error
		return done()
	}

	const { data: key } = TrackedKeySchema.safeParse(body)
	if (!key) return fail(400, 'invalid')
	const { error } = await table.delete().match(key)
	if (error) throw error
	return done()
}

export async function handleDeleteAccount(db: SupabaseClient, store: CookieStore, secure: boolean, timeoutMs?: number): Promise<Response> {
	try {
		if (!(await readUser(db, timeoutMs))) {
			forgetSession(store, secure)
			return fail(401, 'signed_out')
		}
		const { error } = await db.rpc('delete_own_account')
		if (error) throw error
		forgetSession(store, secure)
		return done()
	} catch (error) {
		console.error('DELETE /api/account:', errorText(error))
		return fail(502, 'upstream')
	}
}
