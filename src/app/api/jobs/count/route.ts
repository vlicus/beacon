import { CACHE_CONTROL, countJobs } from '@lib/server/jobs'
import { JobFiltersSchema, paramsToQuery } from '@lib/schemas/jobs-query'
import { db } from '@lib/server/supabase'

export async function GET(request: Request) {
	// The same fallbacks as /api/jobs, so a hand-edited URL counts the jobs its list shows.
	const filters = JobFiltersSchema.parse(paramsToQuery(new URL(request.url).searchParams))
	try {
		return Response.json(await countJobs(db, filters), { headers: { 'Cache-Control': CACHE_CONTROL } })
	} catch (error) {
		console.error('GET /api/jobs/count:', error)
		return Response.json({ error: 'upstream' }, { status: 502 })
	}
}
