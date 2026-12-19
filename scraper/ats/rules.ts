import { PROVINCE_IDS, PROVINCES, type ProvinceId } from '@lib/provinces'
import { LEVELS, type JobInput } from '@lib/schemas/job'

// Pure rules shared by the weekly board discovery and the ingest of company job boards (ATS). They read the
// text a board gives: titles, places and descriptions, in Spanish, English and Catalan.

type Level = (typeof LEVELS)[number]

export type WorkMode = JobInput['work_mode']

/** Lowercase, no accents, and every run of punctuation or spaces as one space: "L'Hospitalet" → "l hospitalet". */
function normalize(text: string) {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

/** A pattern that finds any of the phrases as whole words in normalized text. */
function anyPhrase(phrases: string[]) {
	return new RegExp(phrases.map(phrase => `\\b${phrase}\\b`).join('|'))
}

// ---------- titles ----------

const TECH_WORDS =
	/\b(engineer|engineering|developer|desarrollador|desarrolladora|programador|programadora|programmer|software|frontend|front end|backend|back end|fullstack|full stack|devops|sre|site reliability|data scientist|data engineer|data analyst|data architect|analytics engineer|machine learning|ml engineer|ai engineer|qa|quality assurance|test automation|tester|ios|android|architect|tech lead|technical lead|cto|ingeniero|ingeniera|sysadmin|system administrator|systems administrator|database|dba|it support|helpdesk|help desk)\b/

// Jobs that carry a tech word but are not software work. Hardware and embedded stay in, like Himalayas'
// "Hardware Engineer" category, and so do tech jobs in a sales or marketing team ("Marketing Data Analyst").
const SELLING_THE_PRODUCT = [
	'sales engineer',
	'sales engineering',
	'technical sales',
	'solution sales',
	'solutions sales',
	'sales account',
	'sales development',
	'sales representative',
	'presales',
	'pre sales',
	'account executive',
	'account manager',
	'business development',
	'business developer',
	'technical marketing'
]
const HIRING_FOR_IT = ['recruiter', 'recruiting', 'recruitment', 'talent acquisition', 'talent partner', 'talent engineer', 'sourcer', 'non engineering']
const OTHER_ENGINEERING = [
	'mechanical',
	'mecanico',
	'mecanica',
	'electrical',
	'electrico',
	'electrica',
	'electricos',
	'electricas',
	'civil',
	'procesos',
	'process engineer',
	'chemical',
	'quimico',
	'quimica',
	'structural',
	'estructuras',
	'highways',
	'bridges',
	'caminos',
	'hvac',
	'industrial engineer',
	'ingeniero industrial',
	'ingeniera industrial',
	'manufacturing engineer',
	'field service',
	'obra',
	'obras',
	'construction',
	'construccion'
]
// Not "security" or "seguridad" alone: they also name guards, safety and risk prevention jobs.
const SECURITY_WORDS = anyPhrase([
	'cybersecurity',
	'cyber security',
	'ciberseguridad',
	'infosec',
	'information security',
	'seguridad informatica',
	'seguridad de la informacion',
	'security engineer',
	'security analyst',
	'security operations',
	'cloud security',
	'application security',
	'network security',
	'soc',
	'pentester',
	'penetration tester',
	'ethical hacker'
])

const NOT_TECH_WORDS = anyPhrase([...SELLING_THE_PRODUCT, ...HIRING_FOR_IT, ...OTHER_ENGINEERING])

/** Whether a job title names a software, data, QA, IT, security or hardware job. */
export function isTechTitle(title: string) {
	const text = normalize(title)
	return (TECH_WORDS.test(text) || SECURITY_WORDS.test(text)) && !NOT_TECH_WORDS.test(text)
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

// ---------- places ----------

/** One place of a job: the board's city, region and country joined in `text`, and the ISO code when the API gives one. */
export type Place = { text: string; countryCode?: string | null }

export type Placement = {
	/** ISO 3166-1 alpha-2 codes, sorted. Empty for a remote job open worldwide, like Himalayas' null location. */
	countries: string[]
	provinces: ProvinceId[]
	inSpain: boolean
	/** In Spain, or remote and open to Europe or to the whole world. */
	openToSpain: boolean
}

/** What a name in a place's text stands for. */
type Meaning =
	| { kind: 'province'; province: ProvinceId; alias: string }
	| { kind: 'country'; country: string }
	/** A region a remote job may be open to. */
	| { kind: 'region'; countries: readonly string[] }
	| { kind: 'worldwide' }

const EUROPE = [
	// The European Union
	...[
		'AT',
		'BE',
		'BG',
		'HR',
		'CY',
		'CZ',
		'DK',
		'EE',
		'FI',
		'FR',
		'DE',
		'GR',
		'HU',
		'IE',
		'IT',
		'LV',
		'LT',
		'LU',
		'MT',
		'NL',
		'PL',
		'PT',
		'RO',
		'SK',
		'SI',
		'ES',
		'SE'
	],
	// The rest of Europe
	...['IS', 'LI', 'NO', 'CH', 'GB', 'AD', 'MC', 'SM', 'VA', 'AL', 'BA', 'ME', 'MK', 'RS', 'MD', 'UA']
]

const EUROPE_NAMES = ['europe', 'european', 'european union', 'european economic area', 'emea', 'eu', 'eea', 'cet', 'cest']
const IBERIA_NAMES = ['iberia', 'iberian peninsula']
const WORLDWIDE_NAMES = ['worldwide', 'world wide', 'anywhere', 'global', 'globally', 'international', 'any location']

/** Spanish regions that span several provinces: they say Spain, not which province. */
const SPANISH_REGIONS = [
	'catalonia',
	'catalunya',
	'cataluna',
	'andalusia',
	'andalucia',
	'basque country',
	'pais vasco',
	'euskadi',
	'galicia',
	'comunitat valenciana',
	'comunidad valenciana',
	'valencian community',
	'canary islands',
	'canarias',
	'islas canarias',
	'castilla y leon',
	'castile and leon',
	'castilla la mancha',
	'castile la mancha',
	'extremadura',
	'aragon'
]

/**
 * Country names boards write that Intl.DisplayNames doesn't give. A place field holds no prose, so "us" there is
 * the country ("Remote - US"), not the pronoun.
 */
const EXTRA_COUNTRY_NAMES: Record<string, string> = {
	espanya: 'ES',
	us: 'US',
	usa: 'US',
	'united states of america': 'US',
	uk: 'GB',
	'great britain': 'GB',
	england: 'GB',
	scotland: 'GB',
	wales: 'GB',
	'northern ireland': 'GB',
	'czech republic': 'CZ',
	holland: 'NL',
	turkey: 'TR',
	'south korea': 'KR',
	'hong kong': 'HK',
	'bosnia and herzegovina': 'BA',
	uae: 'AE',
	// Trinidad and Tobago's capital, read before "spain".
	'port of spain': 'TT'
}

/** Codes Intl.DisplayNames names that are not countries (EA is Ceuta and Melilla, IC the Canary Islands). */
const NOT_COUNTRIES = new Set(['AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ'])

/** Every two-letter code Intl.DisplayNames knows, with its English and Spanish names. */
function intlCountryNames() {
	const names: [name: string, code: string][] = []
	const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
	const displays = ['en', 'es'].map(locale => new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' }))
	for (const first of letters) {
		for (const second of letters) {
			const code = first + second
			if (NOT_COUNTRIES.has(code)) continue
			// A retired code like DD (East Germany) is named "Germany" too: keep only the code in use, DE.
			const inUse = Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`
			if (!inUse) continue
			for (const display of displays) {
				const name = display.of(code)
				if (name && name !== code) names.push([normalize(name), code])
			}
		}
	}
	return names
}

/**
 * Spanish cities named like a city or region abroad that is as big or bigger: Guadalajara and León in Mexico, Córdoba
 * in Argentina. Without a country in their place they count only when the job says Spain some other way.
 */
const ALSO_ABROAD = new Set(['cordoba', 'guadalajara', 'merida', 'leon', 'cartagena', 'toledo', 'salamanca', 'valladolid', 'zamora', 'cuenca', 'la rioja'])

/** Valencia is mostly Spain's on these boards: alone it is Spain, unless the job names Venezuela or the US. */
const VALENCIA_ABROAD = ['VE', 'US']

/** Every known name with its meaning, longest first, so "castilla y leon" is read before "leon". */
const NAMES = buildNames()

function buildNames() {
	const names = new Map<string, Meaning>()
	// The first meaning of a name wins: "Granada" is the province, not Grenada's Spanish name.
	const add = (name: string, meaning: Meaning) => {
		if (!names.has(name)) names.set(name, meaning)
	}
	for (const province of PROVINCE_IDS) {
		for (const alias of PROVINCES[province].aliases) add(alias, { kind: 'province', province, alias })
	}
	for (const region of SPANISH_REGIONS) add(region, { kind: 'country', country: 'ES' })
	for (const name of EUROPE_NAMES) add(name, { kind: 'region', countries: EUROPE })
	for (const name of IBERIA_NAMES) add(name, { kind: 'region', countries: ['ES', 'PT'] })
	for (const name of WORLDWIDE_NAMES) add(name, { kind: 'worldwide' })
	for (const [name, country] of Object.entries(EXTRA_COUNTRY_NAMES)) add(name, { kind: 'country', country })
	for (const [name, country] of intlCountryNames()) add(name, { kind: 'country', country })
	return [...names].sort(([a], [b]) => b.length - a.length)
}

/** A street and the first word of its name: "Avda. de Madrid" in Vigo is not Madrid. A bare "c" only before "de". */
const STREET =
	/\b(calle|avda|avenida|paseo|passeig|carrer|plaza|placa|ronda|rambla|camino|cami|carretera|ctra|travesia|c(?= de\b| del\b))( de la| de| del| dels)? [a-z]+\b/g

/** The names a text holds. Each match is cut out, so a shorter name inside it isn't read again. */
function meaningsIn(text: string) {
	let rest = ` ${normalize(text).replace(STREET, ' | ')} `
	const found: Meaning[] = []
	for (const [name, meaning] of NAMES) {
		const needle = ` ${name} `
		if (!rest.includes(needle)) continue
		found.push(meaning)
		// One at a time: replaceAll misses the second of two names in a row, since they share the space between.
		while (rest.includes(needle)) rest = rest.replace(needle, ' | ')
	}
	return found
}

const PROVINCE_BY_POSTAL_PREFIX = new Map<string, ProvinceId>(PROVINCE_IDS.map(province => [PROVINCES[province].code, province]))

type ReadPlace = {
	countries: Set<string>
	/** Each province with the name or postal code that gave it. */
	provinces: { province: ProvinceId; name: string }[]
	regions: (readonly string[])[]
	worldwide: boolean
}

function readPlace(place: Place): ReadPlace {
	const read: ReadPlace = { countries: new Set(), provinces: [], regions: [], worldwide: false }
	if (place.countryCode) read.countries.add(place.countryCode.toUpperCase())
	for (const meaning of meaningsIn(place.text)) {
		if (meaning.kind === 'country') read.countries.add(meaning.country)
		if (meaning.kind === 'province') read.provinces.push({ province: meaning.province, name: meaning.alias })
		if (meaning.kind === 'region') read.regions.push(meaning.countries)
		if (meaning.kind === 'worldwide') read.worldwide = true
	}
	// A Spanish postal code starts with its province's INE code. France's have five digits too, so only in Spain.
	if (read.countries.has('ES')) {
		for (const postalCode of normalize(place.text).match(/\b\d{5}\b/g) ?? []) {
			const province = PROVINCE_BY_POSTAL_PREFIX.get(postalCode.slice(0, 2))
			if (province) read.provinces.push({ province, name: postalCode })
		}
	}
	return read
}

/** "Barcelona; Madrid" or "Madrid / London, UK" are several places in one text. */
function splitPlace(place: Place): Place[] {
	return place.text.split(/[;/]/).map(text => ({ ...place, text }))
}

/** Where a job is, and whether someone in Spain can apply. Europe and worldwide only count for remote jobs. */
export function placeOf(places: Place[], workMode: WorkMode): Placement {
	const read = places.flatMap(splitPlace).map(readPlace)
	const namedCountries = new Set(read.flatMap(place => [...place.countries]))
	const remote = workMode === 'REMOTE'

	const countries = new Set(namedCountries)
	const provinces = new Set<ProvinceId>()
	/** Provinces named like a city abroad, waiting for another sign of Spain. */
	const doubtful = new Set<ProvinceId>()
	let openRegion = false
	let worldwide = false

	for (const place of read) {
		// "Córdoba, Argentina": a place in another country has no Spanish province.
		const abroad = place.countries.size > 0 && !place.countries.has('ES')
		const bare = place.countries.size === 0
		for (const { province, name } of place.provinces) {
			if (abroad) continue
			// A bare "Valencia" next to "Caracas, Venezuela" may be either city: leave it out.
			if (bare && name === 'valencia' && VALENCIA_ABROAD.some(country => namedCountries.has(country))) continue
			if (bare && ALSO_ABROAD.has(name)) doubtful.add(province)
			else provinces.add(province)
		}
		if (!remote) continue
		for (const region of place.regions) {
			for (const country of region) countries.add(country)
			if (region.includes('ES')) openRegion = true
		}
		// "Anywhere in Mexico" is anywhere in Mexico, not the world.
		if (place.worldwide && bare) worldwide = true
	}

	// "Guadalajara" alone may be Mexico's; next to "Madrid" it is Spain's.
	if (namedCountries.has('ES') || provinces.size > 0) {
		for (const province of doubtful) provinces.add(province)
	}
	if (provinces.size > 0) countries.add('ES')

	// Europe also holds ES, but a remote job open to Europe is not in Spain.
	const inSpain = namedCountries.has('ES') || provinces.size > 0
	let countryList = [...countries].sort()
	if (worldwide) countryList = []
	return {
		countries: countryList,
		provinces: [...provinces].sort(),
		inSpain,
		openToSpain: inSpain || openRegion || worldwide
	}
}

// ---------- work mode ----------

type ModeSignals = {
	/** What the board's system says, already read by its adapter; UNKNOWN when it says nothing. */
	structured: WorkMode
	title: string
	places: Place[]
	description: string
}

type KnownMode = Exclude<WorkMode, 'UNKNOWN'>

/** Tech terms that hold a work-mode word: cut out before reading the mode. */
const MODE_NOISE =
	/\b(remote (sensing|monitoring|control|controlled|access|patient|support|friendly)|hybrid (cloud|clouds|app|apps|mobile|vehicle|vehicles|search|architecture|infrastructure|integration))\b/g

/** Single words, for the title and the places, where a mode word is about the job. */
const MODE_WORDS: Record<KnownMode, RegExp> = {
	REMOTE: /\b(remote|remoto|remota|teletrabajo|teletreball|work from home)\b/,
	HYBRID: /\b(hybrid|hibrido|hibrida|hibrid)\b/,
	ONSITE: /\b(on site|onsite|presencial|in office|office based)\b/
}

/** "3 days", "four days", "dos días": up to four, since five office days is no hybrid and 25 days is a holiday. */
const FEW_DAYS = '([1-4]|one|two|three|four|un|uno|dos|tres|cuatro) (dias|days)'

/** "3 days a week", "2 días a la semana", "2 days/week" */
const FEW_DAYS_A_WEEK = `${FEW_DAYS}( (a|per|each|every|por|a la|cada))? (week|semana)`

/** Explicit phrases, for the description, which also talks about the company, the team and the product. */
const MODE_PHRASES: Record<KnownMode, RegExp> = {
	REMOTE: anyPhrase([
		// Not "100% remote work option during pregnancy": a perk of the job, not its mode.
		'100 remote(?! (work |working )?(option|options|allowance|stipend|days?|weeks?))',
		'100 remoto',
		'100 en remoto',
		'100 teletrabajo',
		'100 teletreball',
		'teletrabajo 100',
		'teletreball 100',
		'fully remote',
		'full remote',
		'completely remote',
		'remote (position|role|job|opportunity)',
		'(role|position|job) is (fully )?remote',
		'work remotely from anywhere',
		'location remote',
		'(puesto|trabajo|posicion) en remoto',
		// LinkedIn's workplace tags, which recruiters add to the text: #LI-Remote, #LI-Hybrid, #LI-Onsite
		'li remote'
	]),
	HYBRID: anyPhrase([
		'hybrid (work|working|workplace|model|role|position|setup|set up|schedule|policy|mode|arrangement|format|basis|approach)',
		'on a hybrid',
		`hybrid ${FEW_DAYS}`,
		'(modelo|modalidad|trabajo|puesto|formato|jornada|esquema|regimen) (hibrido|hibrida)',
		// "2 días a la semana en la oficina", "from our Madrid office 3 days a week"
		`${FEW_DAYS_A_WEEK}( \\w+){0,5} (oficina|office)`,
		`(oficina|office)( \\w+){0,5} ${FEW_DAYS_A_WEEK}`,
		// A few remote days are a perk of an office job.
		'\\d+ (remote days|days remote|dias remotos|dias en remoto)',
		'dias de (teletrabajo|teletreball)',
		'li hybrid'
	]),
	ONSITE: anyPhrase([
		'100 presencial',
		'(trabajo|puesto|modalidad|posicion|jornada) presencial',
		'presencial en (nuestras|nuestra|la|las) oficinas?',
		'fully on site',
		'100 on site',
		// Not "on site at customer locations" or "travel on site in Madrid": visits, not where the job is.
		'on ?site (role|position|job)',
		'on ?site (in|at) our',
		// Not a bare "office-based": "remote, office-based or flexible" lists options.
		'office based (role|position|job)',
		'(role|position|job) is office based',
		'in office (role|position)',
		'li on ?site'
	])
}

function modesIn(text: string, patterns: Record<KnownMode, RegExp>) {
	const clean = normalize(text).replace(MODE_NOISE, ' ')
	const modes = Object.keys(patterns) as KnownMode[]
	return modes.filter(mode => patterns[mode].test(clean))
}

/** One mode is that mode. Hybrid, or remote and on-site together, is hybrid. None is null. */
function decide(modes: KnownMode[]): KnownMode | null {
	if (modes.length === 0) return null
	if (modes.length > 1 || modes.includes('HYBRID')) return 'HYBRID'
	return modes[0]
}

/**
 * Remote, hybrid or on-site: first what the system says, then the title and places, then the description.
 * The first that says something decides. It leaves UNKNOWN rather than guess: a wrong mode misleads more than none.
 */
export function workModeOf(signals: ModeSignals): WorkMode {
	if (signals.structured !== 'UNKNOWN') return signals.structured
	const heading = [signals.title, ...signals.places.map(place => place.text)].join(' ')
	const fromHeading = decide(modesIn(heading, MODE_WORDS))
	if (fromHeading) return fromHeading
	return decide(modesIn(signals.description, MODE_PHRASES)) ?? 'UNKNOWN'
}
