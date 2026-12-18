import { z } from 'zod'
import { isoDate, joinPlace, parseJson, type BoardJob, type BoardReader } from '@scraper/ats/board'
import type { Place } from '@scraper/ats/rules'

// https://workable.readme.io/reference/jobs-1. The documented endpoint; on 2026-12-18 it redirected to the
// careers widget (apply.workable.com/api/v1/widget/accounts/{slug}), which fetch follows. ?details=true adds
// the description. Workable sends a job once per place, with the same shortcode.

const LocationSchema = z.object({
	city: z.string().nullable().catch(null),
	region: z.string().nullable().catch(null),
	country: z.string().nullable().catch(null),
	countryCode: z.string().nullable().catch(null)
})

const JobSchema = z.object({
	shortcode: z.string(),
	title: z.string(),
	url: z.string(),
	telecommuting: z.boolean().catch(false),
	locations: z.array(LocationSchema).catch([]),
	city: z.string().nullable().catch(null),
	state: z.string().nullable().catch(null),
	country: z.string().nullable().catch(null),
	description: z.string().nullable().catch(null),
	published_on: z.string().nullable().catch(null)
})

const BodySchema = z.object({ name: z.string().nullable().catch(null), jobs: z.array(JobSchema) })

type WorkableJob = z.infer<typeof JobSchema>

function placesOf(job: WorkableJob): Place[] {
	if (job.locations.length > 0) {
		return job.locations.map(location => ({ text: joinPlace([location.city, location.region, location.country]), countryCode: location.countryCode }))
	}
	const text = joinPlace([job.city, job.state, job.country])
	if (!text) return []
	return [{ text }]
}

function toBoardJob(job: WorkableJob, company: string | null): BoardJob {
	let workMode: BoardJob['workMode'] = 'UNKNOWN'
	if (job.telecommuting) workMode = 'REMOTE'
	return {
		id: job.shortcode,
		title: job.title,
		url: job.url,
		company,
		places: placesOf(job),
		workMode,
		description: job.description,
		salary: null,
		publishedAt: isoDate(job.published_on)
	}
}

/** One job per shortcode, with the places of all its entries. */
function mergeByShortcode(jobs: BoardJob[]) {
	const merged = new Map<string, BoardJob>()
	for (const job of jobs) {
		const first = merged.get(job.id)
		if (!first) {
			merged.set(job.id, job)
			continue
		}
		for (const place of job.places) {
			if (!first.places.some(known => known.text === place.text)) first.places.push(place)
		}
	}
	return [...merged.values()]
}

export const workable: BoardReader = {
	async listJobs(slug, client, { descriptions }) {
		let url = `https://www.workable.com/api/accounts/${slug}`
		if (descriptions) url += '?details=true'
		const answer = await client.get(url)
		const { name, jobs } = parseJson(answer.text, BodySchema, url)
		return mergeByShortcode(jobs.map(job => toBoardJob(job, name)))
	}
}
