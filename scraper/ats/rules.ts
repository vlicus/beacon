import { LEVELS } from '@lib/schemas/job'

// Pure rules shared by the weekly board discovery and the ingest of company job boards (ATS). They read the
// text a board gives: titles, places and descriptions, in Spanish, English and Catalan.

type Level = (typeof LEVELS)[number]

/** Lowercase, no accents, and every run of punctuation or spaces as one space: "L'Hospitalet" → "l hospitalet". */
function normalize(text: string) {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

// ---------- titles ----------

const TECH_WORDS =
	/\b(engineer|engineering|developer|desarrollador|desarrolladora|programador|programadora|programmer|software|frontend|front end|backend|back end|fullstack|full stack|devops|sre|site reliability|data scientist|data engineer|data analyst|data architect|analytics engineer|machine learning|ml engineer|ai engineer|qa|quality assurance|test automation|tester|ios|android|architect|tech lead|technical lead|cto|ingeniero|ingeniera|sysadmin|system administrator|systems administrator|database|dba|it support|helpdesk|help desk)\b/

// Jobs that carry a tech word but are not software work: selling it, hiring for it, or another branch of
// engineering. Hardware and embedded stay in, like Himalayas' "Hardware Engineer" category.
const NOT_TECH_WORDS =
	/\b(sales|presales|pre sales|account executive|account manager|business development|recruiter|recruiting|recruitment|talent|sourcer|marketing|mechanical|mecanico|mecanica|electrical|electrico|electrica|electricos|electricas|civil|procesos|process engineer|chemical|quimico|quimica|structural|estructuras|highways|bridges|caminos|hvac|industrial engineer|ingeniero industrial|ingeniera industrial|manufacturing engineer|obra|obras|construction|construccion)\b/

/** Whether a job title names a software, data, QA, IT or hardware job. */
export function isTechTitle(title: string) {
	const text = normalize(title)
	return TECH_WORDS.test(text) && !NOT_TECH_WORDS.test(text)
}

const LEVEL_WORDS: Record<Level, RegExp> = {
	JUNIOR: /\b(junior|jr|graduate|intern|internship|trainee|becario|becaria|practicas|entry level)\b/,
	MID: /\b(mid|intermediate|semi senior|ssr|medior)\b/,
	// "Semi Senior" is a mid level.
	SENIOR: /(?<!semi )\b(senior|sr|staff|principal)\b/,
	LEAD: /\b(lead|head|manager|director|directora|jefe|jefa|responsable)\b/
}

/** The levels a title names, in seniority order: "Mid/Senior Engineer" → MID and SENIOR. */
export function levelsOf(title: string): Level[] {
	const text = normalize(title)
	return LEVELS.filter(level => LEVEL_WORDS[level].test(text))
}

const LEGAL_SUFFIXES = new Set([
	'sl',
	'slu',
	'sa',
	'sau',
	'inc',
	'ltd',
	'limited',
	'llc',
	'gmbh',
	'bv',
	'ag',
	'sas',
	'srl',
	'spa',
	'plc',
	'corp',
	'corporation',
	'co',
	'nv',
	'se',
	'oy',
	'ab',
	'aps',
	'kg'
])

function companyKey(company: string) {
	// Dots go before the split, so "S.L." becomes "sl" like a plain "SL".
	const words = normalize(company.replaceAll('.', '')).split(' ')
	while (words.length > 1 && LEGAL_SUFFIXES.has(words.at(-1) ?? '')) words.pop()
	return words.join(' ')
}

/** The key that finds one position posted twice: on two boards of a company, once per country, or on Himalayas too. */
export function matchKey(company: string, title: string) {
	return `${companyKey(company)}|${normalize(title)}`
}
