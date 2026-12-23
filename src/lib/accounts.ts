/**
 * Whether readers can have an account. Off, tracking lives in the browser and nothing about accounts shows or answers.
 * Turning it on also needs supabase/pending/tracked_jobs.sql applied, SESSION_SECRET, and the Google provider in Supabase.
 */
export const ACCOUNTS = process.env.NEXT_PUBLIC_ACCOUNTS === 'true'

type Handler = (request: Request) => Response | Promise<Response>

/** A route that does not exist while the accounts are off. */
export function accountsOnly(handler: Handler): Handler {
	if (ACCOUNTS) return handler
	return () => new Response(null, { status: 404 })
}
