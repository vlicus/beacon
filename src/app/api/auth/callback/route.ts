import { accountsOnly } from '@lib/accounts'
import { errorText, PRIVATE, setSessionHint } from '@lib/server/session'
import { sessionDb } from '@lib/server/supabase'

/** Where Google and Supabase send the reader back, with a code that is worth a session only with the login's cookie. */
export const GET = accountsOnly(async request => {
	const { origin, searchParams } = new URL(request.url)
	const code = searchParams.get('code')
	// Always the same page: a return address in the URL could be forged.
	let target = `${origin}/seguimiento?error=login`
	// No code: the reader cancelled.
	if (code) {
		try {
			const { db, store, secure } = await sessionDb()
			const { error } = await db.auth.exchangeCodeForSession(code)
			if (error) throw error
			setSessionHint(store, true, secure)
			target = `${origin}/seguimiento`
		} catch (error) {
			console.error('GET /api/auth/callback:', errorText(error))
		}
	}
	return new Response(null, { status: 303, headers: { ...PRIVATE, Location: target } })
})
