import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextStep, parseAnswered, shouldOffer, TOUR_STEPS } from '@lib/tour'
import Jobs from '@models/jobs'

const filters = (query = '') => Jobs.fromParams(new URLSearchParams(query))
const always = () => true

test('nextStep walks the steps both ways and ends past the last one', () => {
	assert.equal(nextStep(undefined, 1, always), 'FILTERS')
	assert.equal(nextStep('FILTERS', 1, always), 'JOB')
	assert.equal(nextStep('JOB', -1, always), 'FILTERS')
	assert.equal(nextStep(TOUR_STEPS[TOUR_STEPS.length - 1], 1, always), undefined)
	assert.equal(nextStep('FILTERS', -1, always), undefined)
})

test('nextStep skips a step with nothing to point at, both ways', () => {
	const noJobs = (step: string) => step !== 'JOB'
	assert.equal(nextStep('FILTERS', 1, noJobs), 'TABS')
	assert.equal(nextStep('TABS', -1, noJobs), 'FILTERS')
})

test('shouldOffer: only to a new reader on a page with no filters but the country', () => {
	const reader = { answered: false, tracked: 0 }
	assert.equal(shouldOffer({ ...reader, filters: filters() }), true)
	// The proxy adds it for a reader in Latin America: it is not a shared search.
	assert.equal(shouldOffer({ ...reader, filters: filters('country=MX') }), true)
	assert.equal(shouldOffer({ ...reader, filters: filters('tech=react') }), false)
	assert.equal(shouldOffer({ ...reader, filters: filters('country=MX&q=java') }), false)
	assert.equal(shouldOffer({ answered: true, tracked: 0, filters: filters() }), false)
	assert.equal(shouldOffer({ answered: false, tracked: 1, filters: filters() }), false)
})

test('parseAnswered reads anything but a saved answer as not answered', () => {
	assert.equal(parseAnswered('true'), true)
	for (const raw of [null, '', 'false', '{broken']) assert.equal(parseAnswered(raw), false)
})
