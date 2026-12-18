'use client'

import { useRef, useState } from 'react'
import { HydrationBoundary, QueryClient, QueryClientProvider, type DehydratedState } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { BackToTop } from '@components/jobs/back-to-top'
import { JobList } from '@components/jobs/job-list'
import { SearchForm } from '@components/jobs/search-form'
import { SourcesStatus } from '@components/jobs/sources-status'
import { FloatingFooter } from '@components/layout/floating-footer'
import Jobs from '@models/jobs'

// staleTime matches the CDN's s-maxage. The data changes twice a day, so returning to the tab
// does not refetch every loaded page.
const QUERY_OPTIONS = {
	defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } }
}

let browserQueryClient: QueryClient | undefined

function getQueryClient() {
	// A fresh client per server render; one shared client in the browser.
	if (typeof window === 'undefined') return new QueryClient(QUERY_OPTIONS)
	browserQueryClient ??= new QueryClient(QUERY_OPTIONS)
	return browserQueryClient
}

/** `state`: the first page of jobs the server fetched. `now`: the server's render time, so relative dates hydrate unchanged. */
type Props = { state: DehydratedState; now: Date }

/**
 * Filters, source status and the job list. The server renders it on each request with the first page
 * already loaded; after that the filters change in the browser, without a server round trip.
 */
export function JobBoard(context: Props) {
	const { state, now } = context
	const queryClient = getQueryClient()
	const searchParams = useSearchParams()
	const filters = Jobs.fromParams(searchParams)
	const filtersBox = useRef<HTMLDivElement>(null)

	// The server's first page, unless this browser already has the list. Switching language renders the
	// board again, and the server's newer copy would replace the pages the reader had loaded with page 1.
	const [serverState] = useState(() => {
		if (queryClient.getQueryData(Jobs.queryOptions(filters).queryKey)) return undefined
		return state
	})

	return (
		<QueryClientProvider client={queryClient}>
			<HydrationBoundary state={serverState}>
				<div className='grid gap-6'>
					{/* Focusable from code only: BackToTop moves the focus here. */}
					<div ref={filtersBox} tabIndex={-1} className='grid gap-3 outline-none'>
						<SearchForm filters={filters} />
						<SourcesStatus />
					</div>
					{/* Before the list in the DOM: after it, the keyboard would never reach it, since the list loads without end. */}
					<FloatingFooter target={filtersBox} />
					<JobList filters={filters} now={now} />
				</div>
				<BackToTop target={filtersBox} />
			</HydrationBoundary>
		</QueryClientProvider>
	)
}
