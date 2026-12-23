'use client'

import { useEffect, useState } from 'react'
import { useInBrowser } from '@hooks/use-in-browser'

const NONE: ReadonlySet<string> = new Set()

/**
 * The jobs already tracked when the list loaded, which it leaves out. One tracked later, here or in another tab, stays
 * until the next load: taking it out would close the details the reader may be looking at. `list` names the list: with
 * other filters it loads again.
 */
export function useHiddenJobs(list: string, tracked: ReadonlySet<string>, isPending: boolean) {
	const inBrowser = useInBrowser()
	const [loaded, setLoaded] = useState<{ list: string; keys: ReadonlySet<string> }>()

	// Next keeps the page while another one shows (Cache Components): coming back counts as loading the list again.
	useEffect(() => () => setLoaded(undefined), [])

	if (!inBrowser || isPending) return NONE
	if (loaded?.list === list) return loaded.keys
	setLoaded({ list, keys: tracked })
	return tracked
}
