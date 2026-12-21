import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EUR_PER, normalizeSalary } from '@scraper/salary'

const NONE = { salary_min: null, salary_max: null, salary_currency: null, salary_eur: null }

test('a yearly EUR range is kept, and its top is the EUR figure', () => {
	assert.deepEqual(normalizeSalary(50000, 70000, 'EUR', 'annual'), {
		salary_min: 50000,
		salary_max: 70000,
		salary_currency: 'EUR',
		salary_eur: 70000
	})
})

test('a monthly salary becomes yearly', () => {
	assert.deepEqual(normalizeSalary(5000, 6000, 'EUR', 'monthly'), {
		salary_min: 60000,
		salary_max: 72000,
		salary_currency: 'EUR',
		salary_eur: 72000
	})
})

test('an hourly USD rate becomes yearly in USD, and only the filter figure is in EUR', () => {
	assert.deepEqual(normalizeSalary(30, 40, 'USD', 'hourly'), {
		salary_min: 62400,
		salary_max: 83200,
		salary_currency: 'USD',
		salary_eur: Math.round(83200 * EUR_PER.USD)
	})
})

test('a single bound fills both ends of the range', () => {
	const salary = normalizeSalary(null, 90000, 'GBP', 'annual')
	assert.equal(salary.salary_min, 90000)
	assert.equal(salary.salary_max, 90000)
})

test('a range given backwards is put in order', () => {
	const salary = normalizeSalary(80000, 60000, 'EUR', 'annual')
	assert.equal(salary.salary_min, 60000)
	assert.equal(salary.salary_max, 80000)
})

test('an unknown currency keeps the amounts but has no EUR figure', () => {
	assert.deepEqual(normalizeSalary(60000, 80000, 'XYZ', 'annual'), {
		salary_min: 60000,
		salary_max: 80000,
		salary_currency: 'XYZ',
		salary_eur: null
	})
})

test('Latin American currencies the ECB does not quote still get an EUR figure', () => {
	for (const currency of ['PEN', 'COP', 'CLP', 'ARS', 'CRC', 'GTQ']) {
		const { salary_eur } = normalizeSalary(100000, 120000, currency, 'year')
		assert.equal(salary_eur, Math.round(120000 * EUR_PER[currency]), currency)
		assert.ok(salary_eur && salary_eur > 0, currency)
	}
})

test('no usable salary gives all nulls', () => {
	assert.deepEqual(normalizeSalary(0, 0, 'USD', 'annual'), NONE)
	assert.deepEqual(normalizeSalary(null, null, 'USD', 'annual'), NONE)
	assert.deepEqual(normalizeSalary(60000, 80000, null, 'annual'), NONE)
	assert.deepEqual(normalizeSalary(60000, 80000, 'EUR', 'fortnight'), NONE)
})

test("a salary past Postgres integer is dropped, so one bad job can't fail its upsert batch", () => {
	// A yearly figure mislabeled "hourly": 33 million HUF × 2080 hours.
	assert.deepEqual(normalizeSalary(null, 33_000_000, 'HUF', 'hourly'), NONE)
	// The EUR figure can pass the limit on its own: a pound is worth more than a euro.
	assert.deepEqual(normalizeSalary(null, 2_000_000_000, 'GBP', 'annual'), NONE)
})

test('periods are read in any case and in their usual spellings', () => {
	for (const [period, factor] of [
		['Yearly', 1],
		['year', 1],
		['MONTH', 12],
		['weekly', 52],
		['week', 52],
		['daily', 260],
		['day', 260],
		['hour', 2080]
	] as const) {
		assert.equal(normalizeSalary(100, 100, 'EUR', period).salary_max, 100 * factor, period)
	}
})
