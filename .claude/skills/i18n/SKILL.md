---
name: i18n
description: Use when adding, editing, translating or debugging UI copy, aria labels or page metadata in messages/en.json or messages/es.json, formatting dates or numbers for the reader, adding a locale, or touching the locale routing in src/i18n/ or src/proxy.ts.
---

# Translations (next-intl, en and es)

All user-facing copy lives in `messages/en.json` and `messages/es.json`: one nested catalog per locale, with the same keys in both. The library is next-intl 4 with the App Router.

## How it works

- **Locales and URLs.** `src/i18n/routing.ts` defines the locales (`en`, `es`; the default is `es`, for everyone without the cookie: most readers speak Spanish) and `LOCALE_NAMES`. URLs carry no locale (`localePrefix: "never"`): `src/proxy.ts` reads the `NEXT_LOCALE` cookie, else uses Spanish (it drops the browser's `Accept-Language` before next-intl sees it), and rewrites `/ai` to the prerendered `/es/ai` internally, so pages stay static. A prefixed URL (`/es/ai?…`) stores the cookie for a year and redirects to the bare one with the query's commas kept; the language switcher's links point there, for a new tab. A plain click instead sets the cookie in the browser, changes the URL to that language's with `history.replaceState` and calls `router.refresh()`: no page load, and the job list stays in TanStack Query's cache. Before any of that, the proxy sends the home page, when its URL names no `country`, to the reader's Latin American country (the `BEACON_COUNTRY` cookie, else Vercel's IP header); Spain stays on `/`. The proxy's matcher skips `/api`, Next's internals and files with an extension.
- **Translated URLs.** `pathnames` in `src/i18n/routing.ts` maps each page's folder (in English) to its URL in each language: `/tracking` is `/seguimiento` in Spanish. The proxy redirects a URL in the other language to the reader's own. Code always names the folder (`<Link href='/tracking'>`), and a link with a query is an object: `{ pathname: '/', query: 'tech=react' }`.
- **Loading.** `src/i18n/request.ts` takes the locale from the root param (`next/root-params`) and imports that locale's catalog. Route Handlers have no locale: the API returns data, never copy.
- **Types.** `src/global.d.ts` types the messages from `en.json`, so `t("missingKey")` fails `pnpm typecheck`. Nothing checks `es.json` against `en.json`: run the script below.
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

1. Every key goes in **both** files at the same nested path. Keep the two-space JSON indentation, and don't reorder or reformat unrelated keys.
2. Write each locale naturally. Don't leave English text in `es.json`.
3. No hardcoded user-facing text in components, including `aria-label`, `title`, `alt` and `sr-only` text.
4. Namespaces are PascalCase, one per area: `Metadata`, `Header`, `Home`, `Jobs`, `Sources`. Keys are camelCase. Look for an existing key before adding one.
5. Values that are the same in every language stay in code, not in the catalogs. Source names and home pages live in `SOURCES` (`src/lib/sources.ts`), and locale names in `LOCALE_NAMES`.
6. Metadata: `Metadata.title` and `Metadata.description` feed `generateMetadata` in the locale layout.

## Check after editing

`tsc` catches keys used in code but missing from `en.json`. This script catches keys missing from either file, or present in only one. It prints `problems 0` when clean:

```sh
node -e "
const L=['en','es'],F={};
const flat=(o,p='',r={})=>{for(const k in o){const v=o[k],q=p?p+'.'+k:k;v&&typeof v==='object'&&!Array.isArray(v)?flat(v,q,r):r[q]=v}return r};
for(const l of L)F[l]=flat(JSON.parse(require('fs').readFileSync('messages/'+l+'.json','utf8')));
let bad=0;
for(const k in F.en)if(!(k in F.es)){bad++;console.log('missing in es',k)}
for(const k in F.es)if(!(k in F.en)){bad++;console.log('extra in es',k)}
console.log('keys',Object.keys(F.en).length,'problems',bad)"
```

Then look at the copy in both locales at 390 and 1440 px (see the `visual-check` skill): Spanish usually runs longer.

## Adding a locale

1. Add it to `locales` and `LOCALE_NAMES` in `src/i18n/routing.ts`. `generateStaticParams` and the language switcher pick it up from there.
2. Create `messages/<locale>.json` with every key from `en.json`, and add the locale to the check script above.
3. The `/ai` page's prompt (`AiPage.prompt`) is checked for every catalog: add the new locale to the loop in `src/lib/ai-prompt.test.ts`.
