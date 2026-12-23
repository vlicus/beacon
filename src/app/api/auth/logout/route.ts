import { accountsOnly } from '@lib/accounts'
import { errorText, forgetSession, PRIVATE } from '@lib/server/session'
import { sessionDb } from '@lib/server/supabase'

/** Ends this browser's session, or every one of the reader's with ?scope=global. */
export const POST = accountsOnly(async request => {
	const everywhere = new URL(request.url).searchParams.get('scope') === 'global'
	const { db, store, secure } = await sessionDb()
	let scope: 'global' | 'local' = 'local'
	if (everywhere) scope = 'global'
	const { error } = await db.auth.signOut({ scope })
	if (error) {
		console.error('POST /api/auth/logout:', errorText(error))
		// Signed out here but not elsewhere: say so instead of a false "done", and keep the session to try again.
		if (everywhere) return Response.json({ error: 'upstream' }, { status: 502, headers: PRIVATE })
	}
	forgetSession(store, secure)
	return new Response(null, { status: 204, headers: PRIVATE })
})
