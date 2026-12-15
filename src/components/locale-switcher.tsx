"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname } from "@i18n/navigation";
import { LOCALE_NAMES, routing } from "@i18n/routing";
import { toQueryString } from "@lib/schemas";

/** Switching language keeps the page's query, such as the job filters a link from an AI brings. */
export function LocaleSwitcher() {
  // The prerendered header can't know the query: it ships the bare links and the browser adds the query.
  return (
    <Suspense fallback={<LocaleLinks query="" />}>
      <LocaleLinksWithQuery />
    </Suspense>
  );
}

function LocaleLinksWithQuery() {
  return <LocaleLinks query={toQueryString(useSearchParams())} />;
}

function LocaleLinks({ query }: { query: string }) {
  const t = useTranslations("Header");
  const current = useLocale();
  let href = usePathname();
  if (query) href += `?${query}`;

  return (
    <nav aria-label={t("language")} className="flex items-center gap-1 text-sm">
      {/* A full page load of /es/…: the proxy stores the cookie and redirects to the bare URL. Next's client
          navigation would re-encode the query's commas when it follows that redirect. */}
      {routing.locales.map((locale) => (
        <a
          key={locale}
          href={getPathname({ href, locale, forcePrefix: true })}
          lang={locale}
          hrefLang={locale}
          aria-label={LOCALE_NAMES[locale]}
          aria-current={locale === current}
          className="rounded-md px-2 py-1 font-medium uppercase text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:text-foreground aria-[current=true]:underline aria-[current=true]:underline-offset-4"
        >
          {locale}
        </a>
      ))}
    </nav>
  );
}
