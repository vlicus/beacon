import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATS_IDS } from './board'
import { READERS } from './index'

test('readers: one reader per system', () => {
	assert.deepEqual(Object.keys(READERS).sort(), [...ATS_IDS].sort())
})
