import { isoDate, joinPlace, unescapeHtml, type BoardJob, type BoardReader } from '@scraper/ats/board'
import type { Place, WorkMode } from '@scraper/ats/rules'

// The public RSS feed of a Teamtailor careers site, read with regular expressions: the feed is flat, and a
// dependency for it is not worth it. tt:address is the office's street and is never read.

type RssLocation = { name: string; city: string; zip: string; country: string }
type RssItem = { guid: string; title: string; link: string; pubDate: string; description: string; remoteStatus: string; locations: RssLocation[] }

/** A tag's text: CDATA as it is, anything else with its XML entities decoded once. Empty when the tag is missing. */
function tagText(xml: string, tag: string) {
	const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))
	if (!match) return ''
	const text = match[1].trim()
	const cdata = text.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/)
	if (cdata) return cdata[1]
	return unescapeHtml(text)
}

/** Each <item> of the feed, with the fields the reader uses. */
export function itemsOf(xml: string): RssItem[] {
	const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? []
	return items.map(item => ({
		guid: tagText(item, 'guid'),
		title: tagText(item, 'title'),
		link: tagText(item, 'link'),
		pubDate: tagText(item, 'pubDate'),
		description: tagText(item, 'description'),
		remoteStatus: tagText(item, 'remoteStatus'),
		locations: (item.match(/<tt:location>[\s\S]*?<\/tt:location>/g) ?? []).map(location => ({
			name: tagText(location, 'tt:name'),
			city: tagText(location, 'tt:city'),
			zip: tagText(location, 'tt:zip'),
			country: tagText(location, 'tt:country')
		}))
	}))
}

const WORK_MODES: Record<string, WorkMode> = { fully: 'REMOTE', hybrid: 'HYBRID', onsite: 'ONSITE' }

function placesOf(item: RssItem): Place[] {
	return item.locations
		.map(location => ({ text: joinPlace([location.city, location.zip, location.country]) || location.name.trim(), countryCode: null }))
		.filter(place => place.text)
}

function toBoardJob(item: RssItem, company: string | null): BoardJob {
	return {
		id: item.guid,
		title: item.title,
		url: item.link,
		company,
		places: placesOf(item),
		// "none", "temporary" or anything new says nothing about the job as it is.
		workMode: WORK_MODES[item.remoteStatus] ?? 'UNKNOWN',
		description: item.description,
		salary: null,
		publishedAt: isoDate(item.pubDate)
	}
}

export const teamtailor: BoardReader = {
	async listJobs(slug, client) {
		const url = `https://${slug}.teamtailor.com/jobs.rss`
		const { text } = await client.get(url)
		if (!text.includes('<rss')) throw new Error(`${url} did not answer RSS: ${text.slice(0, 80)}`)
		// The channel's own title, the one before the first item, is the company's name.
		const company = tagText(text.split('<item>')[0], 'title') || null
		return itemsOf(text).map(item => toBoardJob(item, company))
	}
}
