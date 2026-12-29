---
name: i18n
description: Use when adding, editing, translating or debugging UI copy, aria labels or page metadata in messages/en.json, messages/es.json or messages/ca.json, formatting dates or numbers for the reader, adding a locale, or touching the locale routing in src/i18n/ or src/proxy.ts.
---

# Translations (next-intl: es, en and ca)

All user-facing copy lives in `messages/es.json`, `messages/en.json` and `messages/ca.json`: one nested catalog per locale, with the same keys in all. The library is next-intl 4 with the App Router.

## How it works

- **Locales and URLs.** `src/i18n/routing.ts` defines the locales (`es`, `en`, `ca`, in the switcher's order; the default is `es`, for everyone without the cookie: most readers speak Spanish) and `LOCALE_NAMES`. URLs carry no locale (`localePrefix: "never"`): `src/proxy.ts` reads the `NEXT_LOCALE` cookie, else uses Spanish (it replaces the browser's `Accept-Language` with `es` before next-intl sees it, which also keeps next-intl from storing a cookie nobody asked for), and rewrites `/ai` to the prerendered `/es/ai` internally, so pages stay static. A prefixed URL (`/en/ai?…`) stores the cookie for a year (`/es/…` only over another language's) and redirects to the bare one with the query's commas kept. The language switcher, a Select that needs JavaScript, instead sets the cookie in the browser, changes the URL to that language's with `history.replaceState` and calls `router.refresh()`: no page load, and the job list stays in TanStack Query's cache. Before any of that, the proxy sends the home page, when its URL names no `country`, to the reader's Latin American country (the `BEACON_COUNTRY` cookie, else Vercel's IP header); Spain stays on `/`. The proxy's matcher skips `/api`, Next's internals and files with an extension.
- **Translated URLs.** `pathnames` in `src/i18n/routing.ts` maps each page's folder (in English) to its URL in each language: `/tracking` is `/seguimiento` in Spanish and `/seguiment` in Catalan. The proxy redirects a URL in another language to the reader's own. Code always names the folder (`<Link href='/tracking'>`), and a link with a query is an object: `{ pathname: '/', query: 'tech=react' }`.
- **Loading.** `src/i18n/request.ts` takes the locale from the root param (`next/root-params`) and imports that locale's catalog. Route Handlers have no locale: the API returns data, never copy.
- **Types.** `src/global.d.ts` types the messages from `en.json`, so `t("missingKey")` fails `pnpm typecheck`. `src/lib/ai-prompt.test.ts` checks that every catalog has the same keys.
- **Reading copy:**
  - Server Components and `generateMetadata` use `const t = await getTranslations("Namespace")` from `next-intl/server`.
  - Client Components use `const t = useTranslations("Namespace")` from `next-intl`. `NextIntlClientProvider` in `src/app/[locale]/layout.tsx` passes every message to the client.
- **Messages are ICU:**
  - Placeholders: `"summary": "… Consulta en {ms} ms."`.
  - Plurals: `{count, plural, one {# oferta} other {# ofertas}}`.
  - Rich text: `t.rich("via", { source, link: (chunks) => <a …>{chunks}</a> })` for `"vía <link>{source}</link>"` (see `job-card.tsx`).
- **Links between pages** use `Link`, `usePathname` and `useRouter` from `@i18n/navigation`, which keep the locale. `next/navigation`'s `usePathname` gives `/es/ai` while prerendering and `/ai` in the browser; next-intl's gives `/ai` in both.

## Dates and numbers

- Relative time ("hace 3 horas"): `useFormatter().relativeTime(date, now)` with `now` from `useNow()`.
- Absolute dates shown in the browser: `date.toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })`, which uses the reader's time zone. next-intl's formatter uses the time zone the server passed to the client, which is UTC on Vercel (see `job-card.tsx` and `job-sheet.tsx`).
- A date rendered on the server and again in the browser must come out the same in both, or hydration fails. Render it only in the browser, or fix `timeZone` in `src/i18n/request.ts`.

## Rules

1. Every key goes in **every** catalog at the same nested path. Keep the two-space JSON indentation, and don't reorder or reformat unrelated keys.
2. Write each locale naturally. Don't leave English text in `es.json` or `ca.json`. In `ca.json` write the apostrophe as ’: ICU reads a straight one before `{` or `<` as an escape.
3. No hardcoded user-facing text in components, including `aria-label`, `title`, `alt` and `sr-only` text.
4. Namespaces are PascalCase, one per area: `Metadata`, `Header`, `Home`, `Jobs`, `Sources`. Keys are camelCase. Look for an existing key before adding one.
5. Values that are the same in every language stay in code, not in the catalogs. Source names and home pages live in `SOURCES` (`src/lib/sources.ts`), and locale names in `LOCALE_NAMES`.
6. Metadata: `Metadata.title` and `Metadata.description` feed `generateMetadata` in the locale layout.

## Check after editing

`tsc` catches keys used in code but missing from `en.json`, and `pnpm test` the ones missing from a catalog or present in only some.

Then look at the copy in every locale at 390 and 1440 px (see the `visual-check` skill): Spanish and Catalan usually run longer.

## Adding a locale

1. Add it to `locales` and `LOCALE_NAMES` in `src/i18n/routing.ts`. `generateStaticParams` and the language switcher pick it up from there.
2. Create `messages/<locale>.json` with every key from `en.json`.
3. The `/ai` page's prompt (`AiPage.prompt`) is checked for every catalog: add the new locale to the loop, and to the keys test, in `src/lib/ai-prompt.test.ts`.
