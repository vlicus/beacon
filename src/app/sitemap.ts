import type { MetadataRoute } from 'next'
import { getPathname } from '@i18n/navigation'
import { SITE_URL } from '@lib/site'

// Every page but the tracking ones, which are each reader's own. In Spanish, the language search engines get: they send no cookie.
export default function sitemap(): MetadataRoute.Sitemap {
	const pages = (['/ai', '/sources', '/privacy'] as const).map(href => ({ url: SITE_URL + getPathname({ href, locale: 'es' }) }))
	return [{ url: SITE_URL }, ...pages]
}
