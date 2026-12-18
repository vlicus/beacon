import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BoardJob } from '@scraper/ats/board'
import { isEligible } from '@scraper/ats/eligible'

/** A minimal tech job with no place, mode or description, changed by `patch`. */
function job(patch: Partial<BoardJob>): BoardJob {
	return {
		id: '1',
		title: 'Backend Engineer',
		url: 'https://a.test/jobs/1',
		company: null,
		places: [],
		workMode: 'UNKNOWN',
		description: null,
		salary: null,
		publishedAt: null,
		...patch
	}
}

test('isEligible: a tech job in Madrid', () => {
	assert.equal(isEligible(job({ places: [{ text: 'Madrid' }] })), true)
})

test('isEligible: not a tech title', () => {
	assert.equal(isEligible(job({ title: 'Account Executive', places: [{ text: 'Madrid' }] })), false)
})

test('isEligible: remote by the system field and open to Europe', () => {
	assert.equal(isEligible(job({ workMode: 'REMOTE', places: [{ text: 'EMEA' }] })), true)
})

test('isEligible: Europe without a remote signal is not open', () => {
	assert.equal(isEligible(job({ workMode: 'UNKNOWN', places: [{ text: 'EMEA' }] })), false)
})

test('isEligible: the description can say remote', () => {
	assert.equal(isEligible(job({ places: [{ text: 'Europe' }], description: '<p>This is a fully remote role.</p>' })), true)
})

test('isEligible: a job abroad', () => {
	assert.equal(isEligible(job({ places: [{ text: 'Mexico City', countryCode: 'MX' }] })), false)
})
