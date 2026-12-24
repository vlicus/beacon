import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardTechs, descriptionBlocks, formatSalary, jobPlaces, shortLocation } from '@lib/job-display'
import type { ProvinceId } from '@lib/provinces'

test("cardTechs puts the searched technologies first, in the job's order, then fills up to five", () => {
	const techs = cardTechs(['go', 'react', 'typescript', 'docker', 'aws', 'kafka'], ['typescript', 'react'])
	assert.deepEqual(
		techs.map(({ id, selected }) => [id, selected]),
		[
			['react', true],
			['typescript', true],
			['go', false],
			['docker', false],
			['aws', false]
		]
	)
	assert.equal(techs[0].label, 'React')
})

test('cardTechs shows an id the dictionary no longer has as it is', () => {
	assert.deepEqual(cardTechs(['retirada'], []), [{ id: 'retirada', label: 'retirada', selected: false }])
})

test('shortLocation: null means anywhere', () => {
	assert.equal(shortLocation(null), null)
})

test('shortLocation keeps the first three places and counts the rest', () => {
	assert.deepEqual(shortLocation('Spain; Portugal; France; Germany'), {
		names: ['Spain', 'Portugal', 'France'],
		more: 1
	})
})

test('shortLocation keeps a name with a comma whole and puts Spain first', () => {
	assert.deepEqual(shortLocation('Albania; Palestine, State of; Andorra; Spain; Zambia'), {
		names: ['Spain', 'Albania', 'Palestine, State of'],
		more: 2
	})
})

test('shortLocation puts the searched country first, by the name Himalayas gives it', () => {
	assert.deepEqual(shortLocation('Spain; Portugal; Argentina; Dominican Republic', 3, 'DO'), {
		names: ['Dominican Republic', 'Spain', 'Portugal'],
		more: 1
	})
})

test("shortLocation names the countries in the reader's language, the searched one first", () => {
	const location = "Albania; Spain; Turkey; Bosnia and Herzegovina; Saint Lucia; Côte d'Ivoire; Virgin Islands, British; Germany; Europe"
	assert.deepEqual(shortLocation(location, Infinity, 'ES', 'es')?.names, [
		'España',
		'Albania',
		'Turquía',
		'Bosnia y Herzegovina',
		'Santa Lucía',
		'Côte d’Ivoire',
		'Islas Vírgenes Británicas',
		'Alemania',
		'Europe'
	])
})

test('shortLocation translates the country of a city and leaves other places as written', () => {
	assert.deepEqual(shortLocation('Lisbon, Portugal; London, United Kingdom; Remote - EMEA', 3, 'ES', 'es')?.names, [
		'Lisbon, Portugal',
		'London, Reino Unido',
		'Remote - EMEA'
	])
})

test('formatSalary: no currency, no salary', () => {
	assert.equal(formatSalary({ salary_min: 60_000, salary_max: 80_000, salary_currency: null }, 'en'), null)
	assert.equal(formatSalary({ salary_min: null, salary_max: null, salary_currency: 'EUR' }, 'en'), null)
})

test("formatSalary shows a range in the job's own currency", () => {
	const text = formatSalary({ salary_min: 60_000, salary_max: 80_000, salary_currency: 'USD' }, 'en')
	assert.ok(text?.includes('60,000') && text.includes('80,000'), text ?? 'null')
})

test('formatSalary shows one amount when the range is a single figure', () => {
	const text = formatSalary({ salary_min: 50_000, salary_max: 50_000, salary_currency: 'EUR' }, 'es')
	assert.ok(text?.includes('50.000') && !/[–-]/.test(text), text ?? 'null')
})

test('descriptionBlocks splits paragraphs on blank lines and keeps line breaks inside one', () => {
	assert.deepEqual(descriptionBlocks('We build tools.\nFor everyone.\n\n\n\nJoin us today.'), [
		{ type: 'paragraph', text: 'We build tools.\nFor everyone.' },
		{ type: 'paragraph', text: 'Join us today.' }
	])
})

test('descriptionBlocks reads the bullets html-to-text and job boards write, nested by indent', () => {
	const text = [' * Python', '   * Django', '- Go', '• Rust', '', '· SQL', '', '1. Call with HR', ' 2) Tech interview'].join('\n')
	assert.deepEqual(descriptionBlocks(text), [
		{
			type: 'list',
			ordered: false,
			items: [
				{ text: 'Python', nested: false },
				{ text: 'Django', nested: true },
				{ text: 'Go', nested: false },
				{ text: 'Rust', nested: false },
				{ text: 'SQL', nested: false }
			]
		},
		{
			type: 'list',
			ordered: true,
			items: [
				{ text: 'Call with HR', nested: false },
				{ text: 'Tech interview', nested: false }
			]
		}
	])
})

test('descriptionBlocks makes a short line with text after it a heading, but not a lead-in or the closing line', () => {
	const text = [
		'WHAT YOU BRING',
		'',
		' * Python',
		'',
		'Benefits',
		'',
		'Remote work.',
		'',
		'As an engineer here, you will:',
		' * Ship',
		'',
		'Originally posted on Himalayas'
	].join('\n')
	assert.deepEqual(
		descriptionBlocks(text).map(block => block.type),
		['heading', 'list', 'heading', 'paragraph', 'paragraph', 'list', 'paragraph']
	)
})

test('descriptionBlocks: no text, no blocks', () => {
	assert.deepEqual(descriptionBlocks(''), [])
	assert.deepEqual(descriptionBlocks('\n \n'), [])
})

const MADRID_BARCELONA = 'Madrid, Community of Madrid, Spain; Barcelona, Catalonia, Spain; Madrid'

test('jobPlaces: an on-site, hybrid or unstated job in Spain shows its cities, each once', () => {
	for (const work_mode of ['ONSITE', 'HYBRID', 'UNKNOWN'] as const) {
		assert.deepEqual(jobPlaces({ location: MADRID_BARCELONA, provinces: ['madrid', 'barcelona'], work_mode }), {
			kind: 'cities',
			names: ['Madrid', 'Barcelona'],
			more: 0
		})
	}
})

test('jobPlaces counts the cities past max', () => {
	const location = 'Madrid, Spain; Barcelona, Spain; Valencia, Spain; Sevilla, Spain'
	assert.deepEqual(jobPlaces({ location, provinces: ['madrid', 'barcelona', 'valencia', 'sevilla'], work_mode: 'HYBRID' }), {
		kind: 'cities',
		names: ['Madrid', 'Barcelona', 'Valencia'],
		more: 1
	})
})

test('jobPlaces finds the city in the ways companies write a place', () => {
	const cases: [string, ProvinceId[], string[]][] = [
		['ES - Barcelona, Spain; ES - Seville, Spain', ['barcelona', 'sevilla'], ['Barcelona', 'Seville']],
		['EMEA - Spain - Barcelona', ['barcelona'], ['Barcelona']],
		['Spain - Boadilla del Monte, Madrid', ['madrid'], ['Boadilla del Monte']],
		['Flex - Madrid, Spain', ['madrid'], ['Madrid']],
		['Madrid Office', ['madrid'], ['Madrid']],
		['Greater Madrid Metropolitan Area', ['madrid'], ['Madrid']],
		['Avenida de Bruselas 7, 28108 Alcobendas', ['madrid'], ['Alcobendas']],
		['Paris;Geneva;Barcelona;', ['barcelona'], ['Paris', 'Geneva', 'Barcelona']],
		['Barcelona (Spain); Dublin 2, D02 PR63, Ireland', ['barcelona'], ['Barcelona', 'Dublin 2']],
		['Spain (Remote), Madrid', ['madrid'], ['Madrid']],
		['Vacarisses, CT', ['barcelona'], ['Vacarisses']],
		// A province's own name is written our way, so two spellings are one city.
		['GRANADA, 18014, Spain', ['granada'], ['Granada']],
		['Malaga; Málaga, Spain', ['malaga'], ['Málaga']]
	]
	for (const [location, provinces, names] of cases) {
		assert.deepEqual(jobPlaces({ location, provinces, work_mode: 'ONSITE' }), { kind: 'cities', names, more: 0 }, location)
	}
})

test('jobPlaces: cities listed with commas read as one place, so the provinces are shown instead', () => {
	assert.deepEqual(jobPlaces({ location: 'Barcelona, Madrid', provinces: ['barcelona', 'madrid'], work_mode: 'HYBRID' }), {
		kind: 'cities',
		names: ['Barcelona', 'Madrid'],
		more: 0
	})
	assert.deepEqual(jobPlaces({ location: 'A Coruña, Bilbao, Gijón & Valencia', provinces: ['a-coruna', 'asturias', 'bizkaia', 'valencia'], work_mode: 'HYBRID' }), {
		kind: 'cities',
		names: ['A Coruña', 'Asturias', 'Bizkaia'],
		more: 1
	})
})

test('jobPlaces: a remote job, or one with no province, is open to its places as before', () => {
	assert.deepEqual(jobPlaces({ location: 'Germany; Spain', provinces: ['madrid'], work_mode: 'REMOTE' }), {
		kind: 'openTo',
		names: ['Spain', 'Germany'],
		more: 0
	})
	assert.deepEqual(jobPlaces({ location: 'Lisbon, Portugal', provinces: [], work_mode: 'ONSITE' }), { kind: 'openTo', names: ['Lisbon, Portugal'], more: 0 })
	assert.equal(jobPlaces({ location: null, provinces: [], work_mode: 'REMOTE' }), null)
})
