import type { MetadataRoute } from 'next'
import { SITE_URL } from '@lib/site'

// /api stays crawlable: the job list loads from /api/jobs in the browser, and a crawler that renders the page needs it.
export default function robots(): MetadataRoute.Robots {
	return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` }
}
