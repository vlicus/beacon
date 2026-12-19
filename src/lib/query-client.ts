import { QueryClient } from '@tanstack/react-query'

// staleTime matches the CDN's s-maxage. The data changes twice a day, so returning to the tab
// does not refetch every loaded page.
const QUERY_OPTIONS = {
	defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } }
}

let browserQueryClient: QueryClient | undefined

/** A fresh client per server render; one client in the browser, shared by every page so their data stays cached between them. */
export default function getQueryClient() {
	if (typeof window === 'undefined') return new QueryClient(QUERY_OPTIONS)
	browserQueryClient ??= new QueryClient(QUERY_OPTIONS)
	return browserQueryClient
}
