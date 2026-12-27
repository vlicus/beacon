'use client'

import useMount from '@hooks/use-mount'
import { OWNER_KEY } from '@lib/visits'

/** Whoever sees the panel is the owner: from now on this browser's visits are not counted. */
export function OwnerMark() {
	useMount(() => {
		try {
			localStorage.setItem(OWNER_KEY, '1')
		} catch {
			// Storage can be blocked: the visits go on counting.
		}
	})
	return null
}
