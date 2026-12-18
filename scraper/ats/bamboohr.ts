import { z } from 'zod'
import { BoardNotFoundError, isoDate, joinPlace, parseJson, type BoardJob, type BoardReader } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// The JSON behind a BambooHR careers page. The list leaves out the description: describeJob asks for one job's
// detail. The detail also carries the application form, which is never read.

const text = z.string().nullable().catch(null)

const JobSchema = z.object({
	id: z.string(),
	jobOpeningName: z.string(),
	location: z.object({ city: text, state: text }).nullable().catch(null),
	atsLocation: z.object({ city: text, province: text, state: text, country: text }).nullable().catch(null),
	isRemote: z.boolean().nullable().catch(null),
	locationType: text
})

const ListSchema = z.object({ result: z.array(JobSchema) })

const DetailSchema = z.object({
	result: z.object({
		jobOpening: z.object({
			description: z.string().catch(''),
			datePosted: text,
			location: z.object({ city: text, postalCode: text, state: text, addressCountry: text }).nullable().catch(null),
			atsLocation: z.object({ city: text, state: text, country: text }).nullable().catch(null)
		})
	})
})

type Job = z.infer<typeof JobSchema>

const careersUrl = (slug: string) => `https://${slug}.bamboohr.com/careers`

function toPlaces(parts: (string | null | undefined)[]): Place[] {
	const place = joinPlace(parts)
	if (!place) return []
	return [{ text: place, countryCode: null }]
}

// '0' is also what a board that never set the field sends, so it says nothing.
function workModeOf(job: Job): WorkMode {
	if (job.locationType === '1' || job.isRemote) return 'REMOTE'
	if (job.locationType === '2') return 'HYBRID'
	return 'UNKNOWN'
}

function toBoardJob(slug: string, job: Job): BoardJob {
	const { location, atsLocation } = job
	return {
		id: job.id,
		title: job.jobOpeningName,
		url: `${careersUrl(slug)}/${job.id}`,
		company: null,
		places: toPlaces([location?.city, location?.state, atsLocation?.city, atsLocation?.province, atsLocation?.state, atsLocation?.country]),
		workMode: workModeOf(job),
		description: null,
		salary: null,
		publishedAt: null
	}
}

export const bamboohr: BoardReader = {
	async listJobs(slug, client) {
		const url = `${careersUrl(slug)}/list`
		const answer = await client.get(url)
		// A company that no longer exists is sent to BambooHR's home page.
		if (new URL(answer.url).hostname === 'www.bamboohr.com') throw new BoardNotFoundError(url)
		const { result } = parseJson(answer.text, ListSchema, url)
		return result.map(job => toBoardJob(slug, job))
	},

	/** The description, the date and the place with its postal code. */
	async describeJob(slug, job, client) {
		const url = `${careersUrl(slug)}/${job.id}/detail`
		const answer = await client.get(url)
		const { description, datePosted, location, atsLocation } = parseJson(answer.text, DetailSchema, url).result.jobOpening
		let places = toPlaces([
			location?.city,
			location?.postalCode,
			location?.state,
			location?.addressCountry,
			atsLocation?.city,
			atsLocation?.state,
			atsLocation?.country
		])
		if (places.length === 0) places = job.places
		return { ...job, description, publishedAt: isoDate(datePosted), places }
	}
}
