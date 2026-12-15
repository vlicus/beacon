"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { JobList } from "@components/job-list";
import { SearchForm } from "@components/search-form";
import { SourcesStatus } from "@components/sources-status";
import { JobFiltersSchema } from "@lib/api";
import { paramsToQuery } from "@lib/schemas";

// staleTime matches the CDN's s-maxage. The data changes twice a day, so returning to the tab
// does not refetch every loaded page.
const QUERY_OPTIONS = {
  defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } },
};

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  // A fresh client per server render; one shared client in the browser.
  if (typeof window === "undefined") return new QueryClient(QUERY_OPTIONS);
  browserQueryClient ??= new QueryClient(QUERY_OPTIONS);
  return browserQueryClient;
}

/**
 * Filters, source status and the job list. It reads the URL, so the page wraps it in Suspense and it
 * renders in the browser: the query and the relative dates never enter the prerendered shell.
 */
export function JobBoard() {
  const searchParams = useSearchParams();
  const filters = JobFiltersSchema.parse(paramsToQuery(searchParams));

  return (
    <QueryClientProvider client={getQueryClient()}>
      <div className="grid gap-6">
        <div className="grid gap-3">
          <SearchForm filters={filters} />
          <SourcesStatus />
        </div>
        <JobList filters={filters} />
      </div>
    </QueryClientProvider>
  );
}
