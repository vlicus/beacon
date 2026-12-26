/** Shares a text with the device's own menu, or copies it where there is none. Closing the menu counts as shared: nothing to say. */
export async function shareText(title: string, text: string, nav: Pick<Navigator, 'share' | 'clipboard'> = navigator) {
	// Missing in Firefox on computers and in some apps' own browsers, whatever its type says.
	if (typeof nav.share === 'function') {
		try {
			await nav.share({ title, text })
			return 'SHARED'
		} catch (error) {
			if (error instanceof Error && error.name === 'AbortError') return 'SHARED'
		}
	}
	try {
		await nav.clipboard.writeText(text)
		return 'COPIED'
	} catch {
		return 'FAILED'
	}
}
