import { createClient } from '@supabase/supabase-js'

/** A Supabase client with the secret key, for a script: no session to keep or refresh. */
export function createDb(env: { supaUrl: string; supaSecretKey: string }) {
	return createClient(env.supaUrl, env.supaSecretKey, {
		auth: { persistSession: false, autoRefreshToken: false }
	})
}

export type Db = ReturnType<typeof createDb>
