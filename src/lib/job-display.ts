import type { Job } from '@lib/schemas/job'
import { normalize, PROVINCES, type ProvinceId } from '@lib/provinces'
import { TECHNOLOGIES, type TechId } from '@lib/technologies'

/** Himalayas writes a country by its English name, the one Intl gives for its code ("Dominican Republic" for DO). */
const ENGLISH_NAMES = new Intl.DisplayNames(['en'], { type: 'region' })

/** Countries the sources write in a way Intl does not: old or ISO names. */
const OTHER_NAMES: Record<string, string> = {
	'Bonaire, Sint Eustatius and Saba': 'BQ',
	'Brunei Darussalam': 'BN',
	'Cabo Verde': 'CV',
	Congo: 'CG',
	'Congo, The Democratic Republic of the': 'CD',
	'Czech Republic': 'CZ',
	'Falkland Islands (Malvinas)': 'FK',
	'Holy See (Vatican City State)': 'VA',
	'Hong Kong': 'HK',
	"Lao People's Democratic Republic": 'LA',
	Macao: 'MO',
	'Micronesia, Federated States of': 'FM',
	Myanmar: 'MM',
	'Palestine, State of': 'PS',
	Pitcairn: 'PN',
	'Russian Federation': 'RU',
	'Saint Helena, Ascension and Tristan da Cunha': 'SH',
	'Saint Martin (French part)': 'MF',
	'Sint Maarten (Dutch part)': 'SX',
	'Syrian Arab Republic': 'SY',
	Turkey: 'TR',
	'United States Minor Outlying Islands': 'UM',
	'Virgin Islands, British': 'VG',
	'Virgin Islands, U.S.': 'VI'
}

/** One spelling for both sides: Himalayas writes "Saint Lucia" and "Bosnia and Herzegovina"; Intl, "St. Lucia" and "Bosnia & Herzegovina". */
const nameKey = (name: string) => normalize(name).replace(/ and /g, ' ').replace(/\bsaint\b/g, 'st')

let codesByName: Map<string, string> | undefined

/** Every country's code by its English name. Built once, on the first place to translate. */
function countryCodes() {
	if (codesByName) return codesByName
	codesByName = new Map(Object.entries(OTHER_NAMES).map(([name, code]) => [nameKey(name), code]))
	const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
	for (const code of letters.flatMap(first => letters.map(second => first + second))) {
		// A retired code has a current country's name: DD, East Germany, is "Germany" too.
		const inUse = Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`
		const name = ENGLISH_NAMES.of(code)
		if (inUse && name && name !== code) codesByName.set(nameKey(name), code)
	}
	return codesByName
}

/** A place with its countries in the reader's language ("Lisbon, Portugal"). What is not a country stays as the source wrote it. */
function translatePlace(place: string, locale: string) {
	// The sources already write in English.
	if (locale === 'en') return place
	const names = new Intl.DisplayNames([locale], { type: 'region' })
	const translate = (text: string) => {
		const code = countryCodes().get(nameKey(text))
		if (!code) return null
		return names.of(code) ?? null
	}
	// Whole first: some names hold a comma ("Palestine, State of").
	return translate(place) ?? place.split(', ').map(part => translate(part) ?? part).join(', ')
}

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
 * none is Spain), named in the reader's language. Null: open to anywhere.
 */
export function shortLocation(location: string | null, max = 3, country = 'ES', locale = 'en') {
	if (!location) return null
	// The scraper joins with "; " because some names hold a comma ("Palestine, State of").
	const places = location.split('; ')
	const searched = places.indexOf(ENGLISH_NAMES.of(country) ?? country)
	if (searched > 0) places.unshift(...places.splice(searched, 1))
	const names = places.slice(0, max).map(place => translatePlace(place, locale))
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
export function jobPlaces({ location, provinces, work_mode }: Pick<Job, 'location' | 'provinces' | 'work_mode'>, max = 3, country?: string, locale?: string) {
	if (location && provinces.length > 0 && work_mode !== 'REMOTE') {
		const cities = citiesOf(location, provinces)
		const names = cities.slice(0, max)
		return { kind: 'cities' as const, names, more: cities.length - names.length }
	}
	const places = shortLocation(location, max, country, locale)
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
