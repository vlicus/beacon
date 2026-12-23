import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { cookies, headers } from 'next/headers'
import { parseSessionKey } from '@lib/server/seal'
import { createSessionDb } from '@lib/server/session'
import { runtime } from '@utils/get-runtime'

const { supaUrl, supaPublishableKey } = runtime

/** For the public data, read-only through RLS and with no reader's session. The browser never talks to Supabase. */
export const db = createClient(supaUrl, supaPublishableKey, {
	auth: { persistSession: false, autoRefreshToken: false }
})

/**
 * The reader's own client, for Route Handlers, which can renew the session's cookies; a page can't. Its answers are
 * never cached. SESSION_SECRET is read here and not in get-runtime.ts: without it only the accounts fail, not the site.
 */
export async function sessionDb() {
	const store = await cookies()
	const secure = process.env.NODE_ENV === 'production'
	const env = {
		url: supaUrl,
		key: supaPublishableKey,
		sessionKey: parseSessionKey(process.env.SESSION_SECRET),
		secure,
		userAgent: (await headers()).get('user-agent')
	}
	return { db: createSessionDb(env, store), store, secure }
}
