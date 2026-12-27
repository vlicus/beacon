import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTranslator } from 'next-intl'
import ca from '../../messages/ca.json'
import en from '../../messages/en.json'
import es from '../../messages/es.json'
import { aiPromptValues } from '@lib/ai-prompt'
import { LATIN_AMERICA } from '@lib/countries'
import { PROVINCE_IDS } from '@lib/provinces'
import { JobsQuerySchema, paramsToQuery } from '@lib/schemas/jobs-query'
import { TECH_IDS } from '@lib/technologies'

test('aiPromptValues gives the page URL, every technology id, the levels, the work modes, every province id and every Latin American country', () => {
	assert.deepEqual(aiPromptValues('https://x.test'), {
		baseUrl: 'https://x.test/',
		techIds: TECH_IDS.join(', '),
		levels: 'JUNIOR, MID, SENIOR, LEAD',
		modes: 'REMOTE, HYBRID, ONSITE',
		provinceIds: PROVINCE_IDS.join(', '),
		countryIds: LATIN_AMERICA.join(', ')
	})
})

/** Every key of a catalog, with its path: "Header.home". */
function keysOf(value: object, path = ''): string[] {
	return Object.entries(value).flatMap(([key, child]) => {
		if (typeof child === 'string') return [path + key]
		return keysOf(child, `${path}${key}.`)
	})
}

test('the three catalogs have the same keys', () => {
	assert.deepEqual(keysOf(es).toSorted(), keysOf(en).toSorted())
	assert.deepEqual(keysOf(ca).toSorted(), keysOf(en).toSorted())
})

/** Every string in a namespace of the catalog, nested ones included. */
function textsOf(value: unknown): string[] {
	if (typeof value === 'string') return [value]
	return Object.values(value as Record<string, unknown>).flatMap(textsOf)
}

for (const [locale, messages] of [
	['en', en],
	['es', es],
	['ca', ca]
] as const) {
	test(`the ${locale} prompt has every value and an example URL that Beacon reads whole`, () => {
		for (const name of ['{baseUrl}', '{techIds}', '{levels}', '{modes}', '{provinceIds}', '{countryIds}']) assert.ok(messages.AiPage.prompt.includes(name), name)

		// Formatting it also catches ICU syntax errors in the long text.
		const values = aiPromptValues('https://x.test')
		const prompt = createTranslator({ locale, messages, namespace: 'AiPage' })('prompt', values)
		const example = `${values.baseUrl}?tech=react,typescript&level=SENIOR&mode=HYBRID&province=madrid&salary=50000`
		assert.ok(prompt.includes(example), 'the example URL')
		assert.ok(prompt.includes(values.techIds), 'the technology ids')
		assert.ok(prompt.includes(values.provinceIds), 'the province ids')
		assert.ok(prompt.includes(values.countryIds), 'the country codes')

		const query = JobsQuerySchema.parse(paramsToQuery(new URL(example).searchParams))
		assert.deepEqual([query.tech, query.level, query.mode, query.province, query.salary], [['react', 'typescript'], ['SENIOR'], ['HYBRID'], ['madrid'], 50_000])
	})

	test(`the ${locale} copy never reads as if every job were remote`, () => {
		const texts = textsOf([messages.Metadata, messages.Home, messages.AiPage, messages.SourcesPage])
		for (const text of texts.filter(text => /remot/i.test(text))) assert.match(text, /híbrid|hybrid/i)
	})
}
