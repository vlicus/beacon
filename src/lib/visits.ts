/** In localStorage of each browser the owner has opened the panel with: its visits are not counted. */
export const OWNER_KEY = 'beacon:owner'

/** Where the visits that come from a shared link are counted: /?ref=linkedin is /ref/linkedin, a page that does not exist. */
export const REF_PATH = '/ref/'

/** Any name works, but only as a plain word: anyone can write the URL, and the panel shows it. */
const REF_NAME = /^[a-z0-9-]{1,30}$/

/**
 * The URL a visit is sent to Vercel Analytics with; null is not sent. A shared link gets a page of its own because the
 * apps often don't say where a visit comes from, and the free plan leaves out utm parameters.
 */
export function countedUrl(url: string, isOwner: boolean) {
	const { origin, pathname, searchParams } = new URL(url)
	if (isOwner || pathname === '/panel') return null
	const ref = searchParams.get('ref')?.toLowerCase() ?? ''
	if (REF_NAME.test(ref)) return origin + REF_PATH + ref
	return url
}
