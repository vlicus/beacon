import { z } from 'zod'

// The scraper's environment: GitHub Actions passes it as repository secrets, `pnpm ingest` and `pnpm discover`
// read .env. Kept apart from the web's (src/utils/get-runtime.ts) on purpose: only the scraper may hold the
// secret key, which bypasses RLS. Read when a script starts, not on import: the discovery needs only Supabase,
// and its dry run needs nothing.

const SupabaseEnvSchema = z.object({
	SUPABASE_URL: z.httpUrl(),
	SUPABASE_SECRET_KEY: z.string().startsWith('sb_secret_')
})

const RuntimeSchema = SupabaseEnvSchema.extend({
	HIMALAYAS_SECRET_KEY: z.string().min(1)
})

/** Supabase only, for the weekly discovery. A missing or wrong variable fails here, by name, before any request. */
export function readSupabaseEnv() {
	const env = SupabaseEnvSchema.parse(process.env)
	return { supaUrl: env.SUPABASE_URL, supaSecretKey: env.SUPABASE_SECRET_KEY }
}

/** Supabase and Himalayas, for the ingest. */
export function readRuntime() {
	const env = RuntimeSchema.parse(process.env)
	return { supaUrl: env.SUPABASE_URL, supaSecretKey: env.SUPABASE_SECRET_KEY, himalayasKey: env.HIMALAYAS_SECRET_KEY }
}

export type ScraperRuntime = ReturnType<typeof readRuntime>
