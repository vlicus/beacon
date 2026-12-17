import { z } from 'zod'

// The scraper's environment: GitHub Actions passes it as repository secrets, `pnpm ingest` reads .env.
// Kept apart from the web's (src/utils/get-runtime.ts) on purpose: only the scraper may hold the
// secret key, which bypasses RLS.
const RuntimeSchema = z.object({
	SUPABASE_URL: z.httpUrl(),
	SUPABASE_SECRET_KEY: z.string().startsWith('sb_secret_'),
	HIMALAYAS_SECRET_KEY: z.string().min(1)
})

const env = RuntimeSchema.parse(process.env)

/** Checked once, when run.ts imports it: a missing or wrong variable fails here, by name, before any request. */
export const runtime = {
	supaUrl: env.SUPABASE_URL,
	supaSecretKey: env.SUPABASE_SECRET_KEY,
	himalayasKey: env.HIMALAYAS_SECRET_KEY
}

export type ScraperRuntime = typeof runtime
