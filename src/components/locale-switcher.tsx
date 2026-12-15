"use client";

import { Suspense, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname, useRouter } from "@i18n/navigation";
import { LOCALE_COOKIE_MAX_AGE, LOCALE_NAMES, routing } from "@i18n/routing";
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

// The same cookie the proxy writes (next-intl's name and SameSite), so either can overwrite the other.
function storeLocale(locale: string) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}

function LocaleLinks({ query }: { query: string }) {
  const t = useTranslations("Header");
  const current = useLocale();
  const router = useRouter();
  let href = usePathname();
  if (query) href += `?${query}`;

  // Same URL, new cookie: the proxy now rewrites to the other language's prerendered page, and refresh
  // swaps it in without a page load. No redirect, so the query's commas stay as they are.
  function switchTo(event: MouseEvent, locale: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (locale === current) return;
    storeLocale(locale);
    router.refresh();
  }

  return (
    <nav aria-label={t("language")} className="flex items-center gap-1 text-sm">
      {/* The href is for a new tab or no JS: a full load of /es/…, where the proxy stores the cookie and
          redirects to the bare URL. */}
      {routing.locales.map((locale) => (
        <a
          key={locale}
          href={getPathname({ href, locale, forcePrefix: true })}
          onClick={(event) => switchTo(event, locale)}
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
