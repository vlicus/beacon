import { z } from 'zod'
import { isoDate, parseJson, unescapeHtml, type BoardJob, type BoardReader } from '@scraper/ats/board'

// https://developers.greenhouse.io/job-board.html. The list leaves the description out unless ?content=true,
// which makes the answer about 15 times larger: only the ingest asks for it.

const JobSchema = z.object({
	id: z.number(),
	title: z.string(),
	absolute_url: z.string(),
	company_name: z.string().nullable().catch(null),
	location: z
		.object({ name: z.string().nullable().catch(null) })
		.nullable()
		.catch(null),
	first_published: z.string().nullable().catch(null),
	updated_at: z.string().nullable().catch(null),
	content: z.string().nullable().catch(null)
})

const BodySchema = z.object({ jobs: z.array(JobSchema) })

type GreenhouseJob = z.infer<typeof JobSchema>

function toBoardJob(job: GreenhouseJob, descriptions: boolean): BoardJob {
	const places = []
	if (job.location?.name) places.push({ text: job.location.name })
	let description = null
	// The content arrives escaped once (&lt;p&gt;).
	if (descriptions && job.content) description = unescapeHtml(job.content)
	return {
		id: String(job.id),
		title: job.title,
		url: job.absolute_url,
		company: job.company_name,
		places,
		// Greenhouse has no work-mode field: the rules read the title, place and description.
		workMode: 'UNKNOWN',
		description,
		salary: null,
		publishedAt: isoDate(job.first_published ?? job.updated_at)
	}
}

export const greenhouse: BoardReader = {
	async listJobs(slug, client, { descriptions }) {
		let url = `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`
		if (descriptions) url += '?content=true'
		const answer = await client.get(url)
		const { jobs } = parseJson(answer.text, BodySchema, url)
		return jobs.map(job => toBoardJob(job, descriptions))
	}
}
