// The hidden game: five quick taps on the logo put the lights out, and a lost boat has to be found with the pointer's light.

const TAPS = 5
const WITHIN_MS = 2000

/** Notes a tap at `now` in `taps`; true when it is the last of five quick ones. */
export function isSecretKnock(taps: number[], now: number) {
	taps.push(now)
	if (taps.length > TAPS) taps.shift()
	if (taps.length < TAPS || now - taps[0] > WITHIN_MS) return false
	taps.length = 0
	return true
}

/** Where the boat waits, in percentages of the screen: never under the logo, where the light starts, nor over the way out. */
export function hideBoat(random = Math.random) {
	return { left: 10 + random() * 70, top: 30 + random() * 45 }
}
