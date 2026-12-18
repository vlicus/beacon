import { ATS_IDS, type AtsId } from '@scraper/ats/board'

// StoreSignal's public list of company job boards (MIT, credited on /fuentes): one row per company and system,
// from the most open jobs to the fewest.

export const STORESIGNAL_CSV_URL = 'https://raw.githubusercontent.com/storesignalhq/ats-job-boards/main/boards.csv'

export type ListedBoard = { ats: AtsId; slug: string; company: string | null }

/** Rows of fields: quoted fields may hold commas and doubled quotes, and lines may end in CRLF. */
function parseCsv(text: string) {
	const rows: string[][] = []
	let row: string[] = []
	let field = ''
	let quoted = false
	for (let index = 0; index < text.length; index++) {
		const char = text[index]
		if (quoted) {
			if (char === '"' && text[index + 1] === '"') {
				field += '"'
				index++
			} else if (char === '"') quoted = false
			else field += char
		} else if (char === '"') quoted = true
		else if (char === ',') {
			row.push(field)
			field = ''
		} else if (char === '\n') {
			row.push(field.replace(/\r$/, ''))
			rows.push(row)
			row = []
			field = ''
		} else field += char
	}
	if (field || row.length > 0) {
		row.push(field.replace(/\r$/, ''))
		rows.push(row)
	}
	return rows
}

export const isAtsId = (value: string): value is AtsId => (ATS_IDS as readonly string[]).includes(value)

// The list comes from a third party and the slug goes into the request's URL, sometimes as a subdomain: anything
// but a plain name could send the request to another host. Every slug in the list on 2026-12-18 was one.
const PLAIN_SLUG = /^[A-Za-z0-9._-]+$/

/** The boards of the 8 systems, in the list's order (most jobs first), each once. */
export function parseBoardsCsv(text: string): ListedBoard[] {
	const [header, ...rows] = parseCsv(text)
	const column = (name: string) => header.indexOf(name)
	const [atsAt, slugAt, companyAt] = [column('ats'), column('slug'), column('company_name')]
	const seen = new Set<string>()
	const boards: ListedBoard[] = []
	for (const row of rows) {
		if (row.length !== header.length) continue
		const [ats, slug, company] = [row[atsAt], row[slugAt], row[companyAt].trim()]
		if (!isAtsId(ats) || !PLAIN_SLUG.test(slug)) continue
		const key = `${ats}/${slug}`
		if (seen.has(key)) continue
		seen.add(key)
		boards.push({ ats, slug, company: company || null })
	}
	return boards
}
