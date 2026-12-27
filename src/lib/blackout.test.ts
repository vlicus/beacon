import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hideBoat, isSecretKnock } from '@lib/blackout'

test('isSecretKnock: five taps within two seconds', () => {
	const taps: number[] = []
	const knock = (at: number) => isSecretKnock(taps, at)
	assert.deepEqual([0, 400, 800, 1200, 1600].map(knock), [false, false, false, false, true])
	// It starts over: the next tap is the first of another five.
	assert.equal(knock(1700), false)
})

test('isSecretKnock: slow taps never open it, and a pause only drops the old ones', () => {
	const slow: number[] = []
	assert.ok([0, 600, 1200, 1800, 2400, 3000, 3600].every(at => !isSecretKnock(slow, at)))
	const paused: number[] = []
	assert.deepEqual(
		[0, 5000, 5100, 5200, 5300, 5400].map(at => isSecretKnock(paused, at)),
		[false, false, false, false, false, true]
	)
})

test('hideBoat: always inside the screen, below the header and above the way out', () => {
	for (const random of [() => 0, () => 0.5, () => 0.999]) {
		const { left, top } = hideBoat(random)
		assert.ok(left >= 10 && left <= 80, `left ${left}`)
		assert.ok(top >= 30 && top <= 75, `top ${top}`)
	}
})
