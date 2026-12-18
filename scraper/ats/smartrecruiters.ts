import { z } from 'zod'
import { isoDate, joinPlace, parseJson, type BoardJob, type BoardReader } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// https://developers.smartrecruiters.com/docs/posting-api. The list comes in pages of 100 and leaves the
// description out: describeJob asks for one posting's ad.

const PAGE_SIZE = 100
// 2,000 postings: past that a company is a staffing agency, and the run should not spend an hour on it.
const MAX_PAGES = 20

const PostingSchema = z.object({
	id: z.string(),
	name: z.string(),
	company: z
		.object({ name: z.string().nullable().catch(null) })
		.nullable()
		.catch(null),
	location: z
		.object({
			city: z.string().nullable().catch(null),
			region: z.string().nullable().catch(null),
			country: z.string().nullable().catch(null),
			remote: z.boolean().catch(false),
			hybrid: z.boolean().catch(false)
		})
		.nullable()
		.catch(null),
	releasedDate: z.string().nullable().catch(null)
})

const PageSchema = z.object({ totalFound: z.number(), content: z.array(PostingSchema) })

const SectionSchema = z
	.object({ title: z.string().nullable().catch(null), text: z.string().nullable().catch(null) })
	.nullable()
	.catch(null)

const DetailSchema = z.object({
	postingUrl: z.string().nullable().catch(null),
	jobAd: z.object({
		sections: z.object({
			companyDescription: SectionSchema,
			jobDescription: SectionSchema,
			qualifications: SectionSchema,
			additionalInformation: SectionSchema
		})
	})
})

type Posting = z.infer<typeof PostingSchema>

const postingsUrl = (slug: string) => `https://api.smartrecruiters.com/v1/companies/${slug}/postings`

function placesOf(posting: Posting): Place[] {
	const location = posting.location
	if (!location) return []
	const text = joinPlace([location.city, location.region])
	const countryCode = location.country?.toUpperCase() ?? null
	// A remote posting may name only its country: the code alone places it.
	if (!text && !countryCode) return []
	return [{ text, countryCode }]
}

function workModeOf(posting: Posting): WorkMode {
	if (posting.location?.hybrid) return 'HYBRID'
	if (posting.location?.remote) return 'REMOTE'
	return 'UNKNOWN'
}

function toBoardJob(slug: string, posting: Posting): BoardJob {
	return {
		id: posting.id,
		title: posting.name,
		url: `https://jobs.smartrecruiters.com/${slug}/${posting.id}`,
		company: posting.company?.name ?? null,
		places: placesOf(posting),
		workMode: workModeOf(posting),
		description: null,
		salary: null,
		publishedAt: isoDate(posting.releasedDate)
	}
}

export const smartrecruiters: BoardReader = {
	async listJobs(slug, client) {
		const jobs: BoardJob[] = []
		for (let page = 0; page < MAX_PAGES; page++) {
			const offset = page * PAGE_SIZE
			const url = `${postingsUrl(slug)}?limit=${PAGE_SIZE}&offset=${offset}`
			const answer = await client.get(url)
			const { totalFound, content } = parseJson(answer.text, PageSchema, url)
			jobs.push(...content.map(posting => toBoardJob(slug, posting)))
			if (content.length === 0 || offset + PAGE_SIZE >= totalFound) break
		}
		return jobs
	},

	/** The ad's four sections, each after its title, and the posting's own page as the link. */
	async describeJob(slug, job, client) {
		const url = `${postingsUrl(slug)}/${job.id}`
		const answer = await client.get(url)
		const { postingUrl, jobAd } = parseJson(answer.text, DetailSchema, url)
		const { companyDescription, jobDescription, qualifications, additionalInformation } = jobAd.sections
		const parts = []
		for (const section of [companyDescription, jobDescription, qualifications, additionalInformation]) {
			if (!section?.text) continue
			if (section.title) parts.push(`<h3>${section.title}</h3>`)
			parts.push(section.text)
		}
		return { ...job, description: parts.join(''), url: postingUrl ?? job.url }
	}
}
