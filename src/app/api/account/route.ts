import { accountsOnly } from '@lib/accounts'
import { sessionDb } from '@lib/server/supabase'
import { handleDeleteAccount } from '@lib/server/tracking'

export const DELETE = accountsOnly(async () => {
	const { db, store, secure } = await sessionDb()
	return handleDeleteAccount(db, store, secure)
})
