import { useSyncExternalStore } from 'react'

const subscribeNever = () => () => {}

/** False on the server and while the page hydrates: what only the browser knows is not there yet. */
export function useInBrowser() {
	return useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false
	)
}
