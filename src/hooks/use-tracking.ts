import { useAccountTracking } from '@hooks/use-account-tracking'
import { useLocalTracking } from '@hooks/use-local-tracking'
import { ACCOUNTS } from '@lib/accounts'

export type Tracking = ReturnType<typeof useAccountTracking>

let hook: () => Tracking = useLocalTracking
if (ACCOUNTS) hook = useAccountTracking

/** The jobs the reader opened and their status, from this browser or, with the accounts on, from their account. */
export const useTracking = hook
