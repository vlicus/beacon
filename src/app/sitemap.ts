import type { MetadataRoute } from 'next'
import { SITE_URL } from '@lib/site'

// Every page but /seguimiento, /aplicadas and /archivadas, which are each reader's own. No locale: URLs carry none (localePrefix "never").
export default function sitemap(): MetadataRoute.Sitemap {
	return [{ url: SITE_URL }, { url: `${SITE_URL}/ai` }, { url: `${SITE_URL}/fuentes` }, { url: `${SITE_URL}/privacidad` }]
}
