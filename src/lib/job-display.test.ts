import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardTechs, descriptionBlocks, formatSalary, shortLocation } from '@lib/job-display'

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
	const text = ['WHAT YOU BRING', '', ' * Python', '', 'Benefits', '', 'Remote work.', '', 'As an engineer here, you will:', ' * Ship', '', 'Originally posted on Himalayas'].join('\n')
	assert.deepEqual(
		descriptionBlocks(text).map(block => block.type),
		['heading', 'list', 'heading', 'paragraph', 'paragraph', 'list', 'paragraph']
	)
})

test('descriptionBlocks: no text, no blocks', () => {
	assert.deepEqual(descriptionBlocks(''), [])
	assert.deepEqual(descriptionBlocks('\n \n'), [])
})
