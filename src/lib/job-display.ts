import type { Job } from '@lib/schemas/job'
import { normalize, PROVINCES, type ProvinceId } from '@lib/provinces'
import { TECHNOLOGIES, type TechId } from '@lib/technologies'

/** Himalayas writes a country by its English name, the one Intl gives for its code ("Dominican Republic" for DO). */
const ENGLISH_NAMES = new Intl.DisplayNames(['en'], { type: 'region' })

const isTechId = (id: string): id is TechId => Object.hasOwn(TECHNOLOGIES, id)

/** The technologies a card shows: the searched ones first, in the job's order, then the rest up to `max`. */
export function cardTechs(jobTechs: string[], selected: string[], max = 5) {
	const toItem = (id: string, isSelected: boolean) => {
		// A row ingested before an id left the dictionary still shows it, as its id.
		let label = id
		if (isTechId(id)) label = TECHNOLOGIES[id].label
		return { id, label, selected: isSelected }
	}
	const picked = jobTechs.filter(id => selected.includes(id)).map(id => toItem(id, true))
	const rest = jobTechs.filter(id => !selected.includes(id)).map(id => toItem(id, false))
	return [...picked, ...rest.slice(0, Math.max(0, max - picked.length))]
}

/**
 * The first `max` places a job is open to, and how many more, with the searched country first (`country`, a code;
 * none is Spain). Null: open to anywhere.
 */
export function shortLocation(location: string | null, max = 3, country = 'ES') {
	if (!location) return null
	// The scraper joins with "; " because some names hold a comma ("Palestine, State of").
	const places = location.split('; ')
	const searched = places.indexOf(ENGLISH_NAMES.of(country) ?? country)
	if (searched > 0) places.unshift(...places.splice(searched, 1))
	const names = places.slice(0, max)
	return { names, more: places.length - names.length }
}

// What companies write around a city: "ES - Barcelona", "EMEA - Spain - Barcelona", "Madrid Office", "28108 Alcobendas".
const BEFORE_CITY = /^(?:(?:ES|Spain|España|EMEA|Flex) - )+/i
const AROUND_CITY = /\b(?:\d{5}|Greater|Metropolitan Area|Office)\b|\((?:Spain|Remote)\)/gi
const NOT_A_CITY = /^(?:Avenida|Avda|Calle|Carrer|Paseo|Passeig|Plaza)\b|^(?:ES|Spain|España)?$/i

/** The city in one place as a company writes it: the first part between commas that is not a street or Spain. */
function cityOf(place: string) {
	const parts = place.replace(BEFORE_CITY, '').split(',')
	return parts.map(part => part.replace(AROUND_CITY, '').trim()).find(part => !NOT_A_CITY.test(part))
}

/** The cities of a job in Spain, each once. A province's own name is written as in PROVINCES ("GRANADA", "Malaga"). */
function citiesOf(location: string, provinces: ProvinceId[]) {
	const labels: string[] = provinces.map(id => PROVINCES[id].label)
	const cities = new Set<string>()
	for (const place of location.split(';')) {
		const city = cityOf(place.trim())
		if (city) cities.add(labels.find(label => normalize(label) === normalize(city)) ?? city)
	}
	// Fewer cities than provinces: the company listed them with commas ("Barcelona, Madrid"), which reads as one place.
	if (cities.size < labels.length) return labels
	return [...cities]
}

/**
 * Where a job is, for the card and the Sheet. A job in a Spanish province that is not remote is at its cities. Any
 * other job is open to its places, as shortLocation lists them for the searched `country`. Null: open to anywhere.
 */
export function jobPlaces({ location, provinces, work_mode }: Pick<Job, 'location' | 'provinces' | 'work_mode'>, max = 3, country?: string) {
	if (location && provinces.length > 0 && work_mode !== 'REMOTE') {
		const cities = citiesOf(location, provinces)
		const names = cities.slice(0, max)
		return { kind: 'cities' as const, names, more: cities.length - names.length }
	}
	const places = shortLocation(location, max, country)
	if (!places) return null
	return { kind: 'openTo' as const, ...places }
}

export type DescriptionBlock =
	| { type: 'heading'; text: string }
	| { type: 'paragraph'; text: string }
	| { type: 'list'; ordered: boolean; items: { text: string; nested: boolean }[] }

// html-to-text writes " * " (nested items indented further) and " 1. "; boards also paste "-", "•" and "·".
const LIST_ITEM = /^(\s*)(?:[*•·-]|(\d+)[.)])\s+(.+)$/

/** A paragraph that reads as a heading: one short line with no closing punctuation. A lead-in ending in ":" stays a paragraph. */
const looksLikeHeading = (text: string) => !text.includes('\n') && text.length <= 60 && !/[.!?:;,]$/.test(text)

/**
 * The structure in a description stored as plain text: paragraphs split by blank lines, list items, and headings.
 * A heading needs text after it, so a closing line like "Originally posted on Himalayas" stays a paragraph.
 */
export function descriptionBlocks(text: string) {
	const blocks: DescriptionBlock[] = []
	let afterBlank = true
	for (const line of text.split('\n')) {
		if (!line.trim()) {
			afterBlank = true
			continue
		}
		const last = blocks.at(-1)
		const item = line.match(LIST_ITEM)
		if (item) {
			const ordered = item[2] !== undefined
			const entry = { text: item[3].trim(), nested: item[1].length > 1 }
			// Blank lines between items don't split a list.
			if (last?.type === 'list' && last.ordered === ordered) last.items.push(entry)
			else blocks.push({ type: 'list', ordered, items: [entry] })
		} else if (last?.type === 'paragraph' && !afterBlank) last.text += `\n${line.trim()}`
		else blocks.push({ type: 'paragraph', text: line.trim() })
		afterBlank = false
	}
	return blocks.map((block, index) => {
		if (block.type === 'paragraph' && index < blocks.length - 1 && looksLikeHeading(block.text)) return { ...block, type: 'heading' as const }
		return block
	})
}

/** The yearly salary in the job's own currency ("$60,000–$80,000"), or null if the job gives none. */
export function formatSalary({ salary_min, salary_max, salary_currency }: Pick<Job, 'salary_min' | 'salary_max' | 'salary_currency'>, locale: string) {
	const low = salary_min ?? salary_max
	const high = salary_max ?? salary_min
	if (!salary_currency || low === null || high === null) return null
	const money = new Intl.NumberFormat(locale, { style: 'currency', currency: salary_currency, maximumFractionDigits: 0 })
	if (low === high) return money.format(low)
	return money.formatRange(low, high)
}
