import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { runtime } from '@utils/get-runtime'

const { supaUrl, supaPublishableKey } = runtime

/** Read-only through RLS. Only Route Handlers use it: the browser never talks to Supabase. */
export const db = createClient(supaUrl, supaPublishableKey, {
	auth: { persistSession: false, autoRefreshToken: false }
})
