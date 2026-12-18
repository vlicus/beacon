import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROVINCE_IDS, PROVINCES } from '@lib/provinces'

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

test('no alias belongs to two provinces', () => {
	const owners = new Map<string, string>()
	for (const id of PROVINCE_IDS) {
		for (const alias of PROVINCES[id].aliases) {
			assert.equal(owners.get(alias), undefined, `"${alias}" is in ${owners.get(alias)} and ${id}`)
			owners.set(alias, id)
		}
	}
})
