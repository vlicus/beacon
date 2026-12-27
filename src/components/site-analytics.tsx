'use client'

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'
import { countedUrl, OWNER_KEY } from '@lib/visits'

function isOwner() {
	try {
		return localStorage.getItem(OWNER_KEY) !== null
	} catch {
		// Storage can be blocked: count the visit.
		return false
	}
}

function beforeSend(event: BeforeSendEvent) {
	const url = countedUrl(event.url, isOwner())
	if (!url) return null
	return { ...event, url }
}

/** Vercel Analytics, minus the owner's visits and with the shared links apart. A Client Component, to pass it a function. */
export function SiteAnalytics() {
	return <Analytics beforeSend={beforeSend} />
}
