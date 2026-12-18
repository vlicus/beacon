import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTechTitle, levelsOf, matchKey, placeOf, workModeOf, type Place } from './rules'

const TECH_TITLES = [
	'Senior Backend Engineer',
	'Desarrollador/a Full Stack (m/f/d)',
	'Ingeniero/a de Software',
	'Data Engineer',
	'QA Automation Engineer',
	'DevOps / SRE',
	'Embedded Software Engineer',
	'Hardware Engineer',
	'Engineering Manager',
	'Programador PHP'
]

// Titles that name an engineer, a technology or a tech team without being a software job.
const NOT_TECH_TITLES = [
	'Sales Engineer',
	'Technical Recruiter',
	'Product Designer',
	'Recruiter, Engineering',
	'Account Executive, Software',
	'Ingeniero/a de procesos',
	'Ingeniero/a Senior de Proyectos Eléctricos',
	'Mechanical Engineer',
	'Civil Engineer - Highways',
	'Marketing Manager'
]

for (const title of TECH_TITLES) {
	test(`isTechTitle: "${title}" is tech`, () => assert.equal(isTechTitle(title), true))
}

for (const title of NOT_TECH_TITLES) {
	test(`isTechTitle: "${title}" is not tech`, () => assert.equal(isTechTitle(title), false))
}

const LEVEL_CASES: [title: string, levels: string[]][] = [
	['Junior Frontend Developer', ['JUNIOR']],
	['Jr. QA', ['JUNIOR']],
	['Software Engineering Intern', ['JUNIOR']],
	['Becario/a de desarrollo', ['JUNIOR']],
	['Graduate Data Analyst', ['JUNIOR']],
	['Mid/Senior AI Engineer', ['MID', 'SENIOR']],
	['Semi Senior Developer', ['MID']],
	['Desarrollador Sénior', ['SENIOR']],
	['Staff Engineer', ['SENIOR']],
	['Sr Backend Dev', ['SENIOR']],
	['Tech Lead', ['LEAD']],
	['Head of Data', ['LEAD']],
	['Jefe/a de Proyecto IT', ['LEAD']],
	['Engineering Manager', ['LEAD']],
	// Words that only start like a level.
	['Internal Tools Engineer', []],
	['Headless CMS Developer', []],
	['Software Engineer', []]
]

for (const [title, levels] of LEVEL_CASES) {
	test(`levelsOf: "${title}"`, () => assert.deepEqual(levelsOf(title), levels))
}

test('matchKey ignores case, accents, punctuation and legal suffixes', () => {
	assert.equal(matchKey('Acme, S.L.', 'Senior Developer (Backend)'), matchKey('ACME SL', 'senior developer backend'))
	assert.equal(matchKey('Café Inc.', 'Dev'), 'cafe|dev')
	assert.equal(matchKey('Canonical Ltd', ' Android Engineer '), 'canonical|android engineer')
	assert.equal(matchKey('Kruger GmbH', 'X'), matchKey('Kruger', 'X'))
})

test('matchKey keeps different titles of one company apart', () => {
	assert.notEqual(matchKey('Acme', 'Backend Engineer'), matchKey('Acme', 'Frontend Engineer'))
})

/** Places given as plain text, with no country code from the API. */
const at = (...texts: string[]): Place[] => texts.map(text => ({ text }))

test('placeOf: a Spanish city gives its province and Spain', () => {
	assert.deepEqual(placeOf(at('Madrid'), 'HYBRID'), { countries: ['ES'], provinces: ['madrid'], inSpain: true, openToSpain: true })
	assert.deepEqual(placeOf(at('Barcelona, Catalonia, Spain'), 'UNKNOWN').provinces, ['barcelona'])
})

test('placeOf: towns and names in other languages find their province', () => {
	assert.deepEqual(placeOf(at('Sant Cugat del Vallès'), 'ONSITE').provinces, ['barcelona'])
	assert.deepEqual(placeOf(at('Donostia'), 'ONSITE').provinces, ['gipuzkoa'])
	assert.deepEqual(placeOf(at('Seville'), 'ONSITE').provinces, ['sevilla'])
})

test('placeOf: the longest name wins over one it contains', () => {
	assert.deepEqual(placeOf(at('San Sebastián de los Reyes'), 'ONSITE').provinces, ['madrid'])
	assert.deepEqual(placeOf(at('La Palma'), 'ONSITE').provinces, ['santa-cruz-de-tenerife'])
})

test('placeOf: a Spanish city name abroad is not Spain', () => {
	const chile = placeOf(at('Santiago, Chile'), 'ONSITE')
	assert.equal(chile.inSpain, false)
	assert.deepEqual(chile.provinces, [])

	const argentina = placeOf(at('Córdoba, Argentina'), 'ONSITE')
	assert.equal(argentina.inSpain, false)
	assert.deepEqual(argentina.countries, ['AR'])
})

test('placeOf: a bare city that also exists abroad is not Spain when the job names that country', () => {
	const venezuela = placeOf(at('Valencia', 'Caracas, Venezuela'), 'ONSITE')
	assert.deepEqual(venezuela.provinces, [])
	assert.equal(venezuela.inSpain, false)

	const withLondon = placeOf(at('Valencia', 'London, UK'), 'HYBRID')
	assert.deepEqual(withLondon.provinces, ['valencia'])
	assert.equal(withLondon.inSpain, true)
})

test('placeOf: a province named like a country is the province', () => {
	assert.deepEqual(placeOf(at('Granada'), 'ONSITE'), { countries: ['ES'], provinces: ['granada'], inSpain: true, openToSpain: true })
})

test("placeOf: the API's country code counts, in any case", () => {
	const bilbao = placeOf([{ text: 'Bilbao', countryCode: 'es' }], 'HYBRID')
	assert.deepEqual(bilbao.provinces, ['bizkaia'])
	assert.deepEqual(bilbao.countries, ['ES'])
})

test('placeOf: a region of several provinces is Spain without a province', () => {
	const catalonia = placeOf(at('Cataluña'), 'UNKNOWN')
	assert.deepEqual(catalonia.provinces, [])
	assert.equal(catalonia.inSpain, true)
})

test('placeOf: a job in several countries lists them all, sorted', () => {
	const place = placeOf(at('Lisbon, Portugal', 'Madrid, Spain'), 'HYBRID')
	assert.deepEqual(place.countries, ['ES', 'PT'])
	assert.deepEqual(place.provinces, ['madrid'])
})

test('placeOf: remote in Spain is in Spain', () => {
	const place = placeOf(at('Remote - Spain'), 'REMOTE')
	assert.equal(place.inSpain, true)
	assert.equal(place.openToSpain, true)
})

test('placeOf: remote across Europe is open to Spain and lists the European countries', () => {
	const place = placeOf(at('Remote - EMEA'), 'REMOTE')
	for (const country of ['ES', 'DE', 'GB']) assert.ok(place.countries.includes(country), country)
	assert.equal(place.inSpain, false)
	assert.equal(place.openToSpain, true)
})

test('placeOf: remote worldwide is open to Spain with no country list', () => {
	assert.deepEqual(placeOf(at('Anywhere'), 'REMOTE'), { countries: [], provinces: [], inSpain: false, openToSpain: true })
})

test('placeOf: remote with no region, or with a region away from Spain, is not open to Spain', () => {
	assert.equal(placeOf(at('Remote'), 'REMOTE').openToSpain, false)
	assert.equal(placeOf([], 'REMOTE').openToSpain, false)
	assert.equal(placeOf(at('Remote - LATAM'), 'REMOTE').openToSpain, false)
	assert.equal(placeOf(at('Remote, Americas'), 'REMOTE').openToSpain, false)

	assert.equal(placeOf(at('Remote - US'), 'REMOTE').openToSpain, false)

	const unitedStates = placeOf(at('Remote - United States'), 'REMOTE')
	assert.deepEqual(unitedStates.countries, ['US'])
	assert.equal(unitedStates.openToSpain, false)
})

test('placeOf: "us" is not read as a country, so a Spanish office next to it keeps its province', () => {
	assert.deepEqual(placeOf(at('Join us in Madrid'), 'ONSITE').provinces, ['madrid'])
})

test('placeOf: a Spanish region whose name holds a province is the region', () => {
	const castile = placeOf(at('Castilla y León'), 'UNKNOWN')
	assert.deepEqual(castile.provinces, [])
	assert.equal(castile.inSpain, true)
})

test('placeOf: Europe or worldwide only count for remote jobs', () => {
	assert.equal(placeOf(at('EMEA'), 'UNKNOWN').openToSpain, false)
	assert.equal(placeOf(at('Global'), 'ONSITE').openToSpain, false)
})

/** A job whose system gives no work mode, with only what each case adds. */
const signals = (patch: Partial<Parameters<typeof workModeOf>[0]>) => ({
	structured: 'UNKNOWN' as const,
	title: 'Backend Engineer',
	places: [],
	description: '',
	...patch
})

const MODE_CASES: [name: string, patch: Partial<Parameters<typeof workModeOf>[0]>, mode: string][] = [
	['the title says remote', { title: 'Backend Engineer (Remote)' }, 'REMOTE'],
	['the place says hybrid', { places: [{ text: 'Madrid - Hybrid' }] }, 'HYBRID'],
	["the system's own field wins over the title", { structured: 'ONSITE', title: 'Backend Engineer (Remote)' }, 'ONSITE'],
	['a fully on-site role in Spanish', { description: 'Puesto 100% presencial en nuestras oficinas de Madrid.' }, 'ONSITE'],
	['office days a week in Spanish', { description: 'Modelo híbrido: 2 días a la semana en la oficina.' }, 'HYBRID'],
	['office days a week in English', { description: "You'll work from our Madrid office 3 days a week." }, 'HYBRID'],
	['fully remote in Spanish', { description: 'Trabajo 100% en remoto desde cualquier lugar de España.' }, 'REMOTE'],
	['fully remote in Catalan', { description: 'Teletreball 100%.' }, 'REMOTE'],
	['remote or on-site at once is hybrid', { description: 'Fully remote, or on-site in our Madrid office if you prefer.' }, 'HYBRID'],
	['a remote-friendly culture says nothing', { description: 'We have a remote-friendly culture.' }, 'UNKNOWN'],
	['a few remote days a month is hybrid', { description: 'Flexible hours and 2 remote days per month.' }, 'HYBRID'],
	['visits to clients say nothing', { description: 'Occasional on-site visits to clients.' }, 'UNKNOWN'],
	['a remote team says nothing about the role', { description: 'We are a remote team.' }, 'UNKNOWN'],
	['hybrid cloud is technology, not a work mode', { description: 'Experience with hybrid cloud and hybrid apps.' }, 'UNKNOWN'],
	['remote sensing is a field, not a work mode', { title: 'Remote Sensing Engineer' }, 'UNKNOWN'],
	['the title and places win over the description', { places: [{ text: 'Remote - Spain' }], description: 'An office-based role.' }, 'REMOTE'],
	['no signal at all', {}, 'UNKNOWN']
]

for (const [name, patch, mode] of MODE_CASES) {
	test(`workModeOf: ${name}`, () => assert.equal(workModeOf(signals(patch)), mode))
}
