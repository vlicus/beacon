import { z } from 'zod'
import { isoDate, joinPlace, parseJson, SalaryPeriodSchema, type BoardJob, type BoardReader, type BoardSalary } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// https://docs.recruitee.com/reference/intro-to-careers-site-api. One answer holds every offer, with its
// description. The recruiter's inbox (mailbox_email) and the application questions are never read.

const LocationSchema = z.object({
	city: z.string().nullable().catch(null),
	postal_code: z.string().nullable().catch(null),
	state: z.string().nullable().catch(null),
	country: z.string().nullable().catch(null),
	country_code: z.string().nullable().catch(null)
})

// Some boards send the amounts as text.
const AmountSchema = z.union([z.number(), z.string()]).nullable().catch(null)

const OfferSchema = z.object({
	id: z.number(),
	title: z.string(),
	careers_url: z.string(),
	company_name: z.string().nullable().catch(null),
	status: z.string(),
	remote: z.boolean().nullable().catch(null),
	hybrid: z.boolean().nullable().catch(null),
	on_site: z.boolean().nullable().catch(null),
	locations: z.array(LocationSchema).catch([]),
	city: z.string().nullable().catch(null),
	postal_code: z.string().nullable().catch(null),
	state_name: z.string().nullable().catch(null),
	country: z.string().nullable().catch(null),
	country_code: z.string().nullable().catch(null),
	description: z.string().catch(''),
	requirements: z.string().catch(''),
	salary: z
		.object({ min: AmountSchema, max: AmountSchema, currency: z.string().nullable().catch(null), period: z.string().nullable().catch(null) })
		.nullable()
		.catch(null),
	published_at: z.string().nullable().catch(null)
})

const BodySchema = z.object({ offers: z.array(OfferSchema) })

type Offer = z.infer<typeof OfferSchema>

function placesOf(offer: Offer): Place[] {
	if (offer.locations.length > 0) {
		return offer.locations.map(location => ({
			text: joinPlace([location.city, location.postal_code, location.state, location.country]),
			countryCode: location.country_code
		}))
	}
	const text = joinPlace([offer.city, offer.postal_code, offer.state_name, offer.country])
	if (!text && !offer.country_code) return []
	return [{ text, countryCode: offer.country_code }]
}

function workModeOf(offer: Offer): WorkMode {
	if (offer.hybrid) return 'HYBRID'
	if (offer.remote) return 'REMOTE'
	if (offer.on_site) return 'ONSITE'
	return 'UNKNOWN'
}

function toNumber(amount: number | string | null) {
	if (amount === null || amount === '') return null
	const number = Number(amount)
	if (!Number.isFinite(number)) return null
	return number
}

function salaryOf(offer: Offer): BoardSalary | null {
	const salary = offer.salary
	if (!salary?.currency) return null
	const min = toNumber(salary.min)
	const max = toNumber(salary.max)
	if (min === null && max === null) return null
	const period = SalaryPeriodSchema.safeParse(salary.period)
	if (!period.success) return null
	return { min, max, currency: salary.currency, period: period.data }
}

/** "2026-12-18 08:27:43 UTC" as ISO. */
function publishedAt(value: string | null) {
	if (!value) return null
	return isoDate(value.replace(' UTC', 'Z').replace(' ', 'T'))
}

function toBoardJob(offer: Offer): BoardJob {
	return {
		id: String(offer.id),
		title: offer.title,
		url: offer.careers_url,
		company: offer.company_name,
		places: placesOf(offer),
		workMode: workModeOf(offer),
		description: offer.description + offer.requirements,
		salary: salaryOf(offer),
		publishedAt: publishedAt(offer.published_at)
	}
}

export const recruitee: BoardReader = {
	async listJobs(slug, client) {
		const url = `https://${slug}.recruitee.com/api/offers/`
		const answer = await client.get(url)
		const { offers } = parseJson(answer.text, BodySchema, url)
		return offers.filter(offer => offer.status === 'published').map(toBoardJob)
	}
}
