import { z } from 'zod'
import { isoDate, joinPlace, parseJson, SalaryPeriodSchema, type BoardJob, type BoardReader, type BoardSalary } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// https://developers.ashbyhq.com/docs/public-job-posting-api. One answer holds every job, with its description;
// includeCompensation=true adds the salary.

const WORK_MODES: Record<string, WorkMode> = { Remote: 'REMOTE', Hybrid: 'HYBRID', OnSite: 'ONSITE' }

const AddressSchema = z
	.object({
		postalAddress: z
			.object({
				addressLocality: z.string().nullable().catch(null),
				addressRegion: z.string().nullable().catch(null),
				addressCountry: z.string().nullable().catch(null)
			})
			.catch({ addressLocality: null, addressRegion: null, addressCountry: null })
	})
	.nullable()
	.catch(null)

const ComponentSchema = z.object({
	compensationType: z.string(),
	interval: z.string().nullable().catch(null),
	currencyCode: z.string().nullable().catch(null),
	minValue: z.number().nullable().catch(null),
	maxValue: z.number().nullable().catch(null)
})

const JobSchema = z.object({
	id: z.string(),
	title: z.string(),
	jobUrl: z.string(),
	location: z.string().nullable().catch(null),
	address: AddressSchema,
	secondaryLocations: z.array(z.object({ location: z.string().nullable().catch(null), address: AddressSchema })).catch([]),
	workplaceType: z.string().nullable().catch(null),
	isRemote: z.boolean().nullable().catch(null),
	// Missing means listed, as on most boards.
	isListed: z.boolean().catch(true),
	descriptionHtml: z.string().nullable().catch(null),
	compensation: z
		.object({ summaryComponents: z.array(ComponentSchema).catch([]) })
		.nullable()
		.catch(null),
	publishedAt: z.string().nullable().catch(null)
})

const BodySchema = z.object({ jobs: z.array(JobSchema) })

type AshbyJob = z.infer<typeof JobSchema>
type Address = z.infer<typeof AddressSchema>

function placeOfLocation(location: string | null, address: Address): Place | null {
	const postal = address?.postalAddress
	const text = joinPlace([location, postal?.addressLocality, postal?.addressRegion, postal?.addressCountry])
	if (!text) return null
	return { text }
}

function placesOf(job: AshbyJob): Place[] {
	const places = [placeOfLocation(job.location, job.address)]
	for (const secondary of job.secondaryLocations) places.push(placeOfLocation(secondary.location, secondary.address))
	return places.filter(place => place !== null)
}

function workModeOf(job: AshbyJob): WorkMode {
	const mode = WORK_MODES[job.workplaceType ?? '']
	if (mode) return mode
	if (job.isRemote) return 'REMOTE'
	return 'UNKNOWN'
}

/** The Salary component. Its interval reads "1 YEAR": the second word is the period. */
function salaryOf(job: AshbyJob): BoardSalary | null {
	const salary = job.compensation?.summaryComponents.find(component => component.compensationType === 'Salary')
	if (!salary?.currencyCode) return null
	if (salary.minValue === null && salary.maxValue === null) return null
	const period = SalaryPeriodSchema.safeParse(salary.interval?.split(' ')[1]?.toLowerCase())
	if (!period.success) return null
	return { min: salary.minValue, max: salary.maxValue, currency: salary.currencyCode, period: period.data }
}

function toBoardJob(job: AshbyJob): BoardJob {
	return {
		id: job.id,
		title: job.title,
		url: job.jobUrl,
		company: null,
		places: placesOf(job),
		workMode: workModeOf(job),
		description: job.descriptionHtml,
		salary: salaryOf(job),
		publishedAt: isoDate(job.publishedAt)
	}
}

export const ashby: BoardReader = {
	async listJobs(slug, client) {
		const url = `https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=true`
		const answer = await client.get(url)
		const { jobs } = parseJson(answer.text, BodySchema, url)
		// An unlisted job is meant to be seen only through a direct link.
		return jobs.filter(job => job.isListed).map(toBoardJob)
	}
}
