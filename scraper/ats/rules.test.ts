import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTechTitle, levelsOf, matchKey } from './rules'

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
