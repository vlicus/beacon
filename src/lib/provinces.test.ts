import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROVINCE_IDS, PROVINCES, provinceMatches } from '@lib/provinces'

test('there are 52 provinces: the 50 plus Ceuta and Melilla', () => {
	assert.equal(PROVINCE_IDS.length, 52)
	assert.ok(PROVINCE_IDS.includes('ceuta'))
	assert.ok(PROVINCE_IDS.includes('melilla'))
})

test('every province id is a URL-safe slug', () => {
	for (const id of PROVINCE_IDS) assert.match(id, /^[a-z]+(-[a-z]+)*$/)
})

test('provinces are listed in the order of their Spanish name', () => {
	const labels = PROVINCE_IDS.map(id => PROVINCES[id].label)
	const sorted = labels.toSorted((a, b) => a.localeCompare(b, 'es'))
	assert.deepEqual(labels, sorted)
})

test('aliases are written the way the place rules normalize text', () => {
	for (const id of PROVINCE_IDS) {
		for (const alias of PROVINCES[id].aliases) assert.match(alias, /^[a-z0-9]+( [a-z0-9]+)*$/, `${id}: "${alias}"`)
	}
})

test('each province has its own INE code, 01 to 52, the first two digits of its postal codes', () => {
	const codes = PROVINCE_IDS.map(id => PROVINCES[id].code).toSorted()
	const expected = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, '0'))
	assert.deepEqual(codes, expected)
	assert.equal(PROVINCES.madrid.code, '28')
	assert.equal(PROVINCES.barcelona.code, '08')
	assert.equal(PROVINCES['illes-balears'].code, '07')
})

test('no alias belongs to two provinces', () => {
	const owners = new Map<string, string>()
	for (const id of PROVINCE_IDS) {
		for (const alias of PROVINCES[id].aliases) {
			assert.equal(owners.get(alias), undefined, `"${alias}" is in ${owners.get(alias)} and ${id}`)
			owners.set(alias, id)
		}
	}
})

test('provinceMatches finds a province by its name or a town, without accents or case', () => {
	assert.equal(provinceMatches('a-coruna', 'Coruña'), true)
	assert.equal(provinceMatches('a-coruna', 'coruna'), true)
	assert.equal(provinceMatches('alava', 'vitoria'), true)
	assert.equal(provinceMatches('bizkaia', 'Bilb'), true)
	assert.equal(provinceMatches('madrid', 'bilbao'), false)
	assert.equal(provinceMatches('madrid', ''), true)
})
