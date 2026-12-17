import 'server-only'
import { z } from 'zod'

// The web server's environment. The scraper's, with the secret keys, is in scraper/runtime.ts.
const RuntimeSchema = z.object({
	SUPABASE_URL: z.httpUrl(),
	// The prefix check stops a secret key (which bypasses RLS) from ever reaching the web server.
	SUPABASE_PUBLISHABLE_KEY: z.string().startsWith('sb_publishable_')
})

const env = RuntimeSchema.parse(process.env)

/** Checked once, when first imported: a missing or wrong variable fails here, by name. */
export const runtime = {
	supaUrl: env.SUPABASE_URL,
	supaPublishableKey: env.SUPABASE_PUBLISHABLE_KEY
}
