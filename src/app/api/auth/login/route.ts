import { accountsOnly } from '@lib/accounts'
import { errorText, PRIVATE } from '@lib/server/session'
import { sessionDb } from '@lib/server/supabase'

/** Sends the reader to Google. A plain form posts here, so it works without JavaScript. */
export const POST = accountsOnly(async request => {
	const { origin } = new URL(request.url)
	let target = `${origin}/seguimiento?error=login`
	try {
		const { db } = await sessionDb()
		const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/api/auth/callback` } })
		if (error) throw error
		if (data.url) target = data.url
	} catch (error) {
		console.error('POST /api/auth/login:', errorText(error))
	}
	// 303: the browser follows it with a GET.
	return new Response(null, { status: 303, headers: { ...PRIVATE, Location: target } })
})
