import type { MetadataRoute } from 'next'
import { SITE_URL } from '@lib/site'

// Every page, without a locale: URLs carry none (localePrefix "never").
export default function sitemap(): MetadataRoute.Sitemap {
	return [{ url: SITE_URL }, { url: `${SITE_URL}/ai` }, { url: `${SITE_URL}/fuentes` }]
}
