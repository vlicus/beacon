import { accountsOnly } from '@lib/accounts'
import { sessionDb } from '@lib/server/supabase'
import { handleTracking } from '@lib/server/tracking'

const handle = accountsOnly(async request => {
	const { db, store, secure } = await sessionDb()
	return handleTracking(request, db, store, secure)
})

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE }
