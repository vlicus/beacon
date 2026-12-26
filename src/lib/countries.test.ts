import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { countryOptions, homeCountry, LATIN_AMERICA } from '@lib/countries'

test('there are 18 Latin American countries, Brazil not among them', () => {
	assert.equal(LATIN_AMERICA.length, 18)
	assert.ok(!(LATIN_AMERICA as readonly string[]).includes('BR'))
})

test('homeCountry: with no cookie, a Latin American IP picks its country and any other picks Spain', () => {
	assert.equal(homeCountry(undefined, 'MX'), 'MX')
	assert.equal(homeCountry(undefined, 'BR'), null)
	assert.equal(homeCountry(undefined, null), null)
})

test('homeCountry: the cookie beats the IP, and a cookie that is not a Latin American country means Spain', () => {
	assert.equal(homeCountry('ES', 'MX'), null)
	assert.equal(homeCountry('XX', 'MX'), null)
	assert.equal(homeCountry('AR', 'MX'), 'AR')
})

test('countryOptions: Spain and the 18 countries, all in the order of their name', () => {
	const options = countryOptions('es')
	assert.equal(options.length, 19)
	assert.deepEqual(options.find(option => option.id === null), { id: null, label: 'España' })
	const labels = options.map(option => option.label)
	assert.deepEqual(labels, labels.toSorted((a, b) => a.localeCompare(b, 'es')))
	assert.ok(labels.includes('México'))
	assert.ok(labels.includes('República Dominicana'))
})

test('refresh_job_index covers Spain and every Latin American country', () => {
	// Its newest version. A country missing there would show an empty list.
	const folder = 'supabase/migrations'
	const versions = readdirSync(folder).sort().map(name => readFileSync(`${folder}/${name}`, 'utf8')).filter(sql => sql.includes('function public.refresh_job_index()'))
	const list = versions.at(-1)?.match(/unnest\(array\[([^\]]+)\]\) as c\(code\)/)?.[1] ?? ''
	assert.deepEqual([...list.matchAll(/'([A-Z]{2})'/g)].map(match => match[1]), ['ES', ...LATIN_AMERICA])
})
