---
name: new-route
description: Use when adding a new page or API route to the app, renaming or removing one, or when a page is missing its copy, metadata, link or Suspense boundary. Lists every file a route touches so none is left half done.
---

# Adding a route

This is Next.js 16.5 with `cacheComponents` on. Its APIs differ from older versions: read the guide for any Next API you use in `node_modules/next/dist/docs/` before writing it (see `AGENTS.md`).

## A page

Pages live under the locale segment: `src/app/[locale]/<name>/page.tsx` in the language of the reader's cookie, answers at the URLs that `pathnames` in `src/i18n/routing.ts` gives it: the folder is in English, and Spanish has its own (see the `i18n` skill). Without its line there, `Link` rejects the page. The locale layout already provides `<html lang>`, the header, `NextIntlClientProvider` and `generateStaticParams` for both locales. `src/app/[locale]/ai/page.tsx` is a complete example: static, with its own `generateMetadata`, sections with `h2`s, and a Client Component (`AiPromptDialog`) inside a Server Component page.

1. **Page file.** A Server Component shaped like `src/app/[locale]/page.tsx`:

   ```tsx
   export default async function TrackerPage() {
     const t = await getTranslations("Tracker");
     return (
       <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
         <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">{t("title")}</h1>
         …
       </main>
     );
   }
   ```

   One `<main>` and one `h1` per page.

2. **Copy.** A PascalCase namespace named after the page, in `messages/en.json` and `messages/es.json`. No hardcoded text in the components, `aria-label` and `sr-only` included. See the `i18n` skill.

3. **Metadata and SEO.** The locale layout sets the site-wide title and description (`Metadata.title`, `Metadata.description`), `metadataBase` (`SITE_URL` in `src/lib/site.ts`) and the Open Graph and Twitter tags with the shared image `public/og.png`. A page that needs its own title and description exports `generateMetadata`, reading `getTranslations` with keys in its own namespace; og:title and og:description follow them. Every page also:
   - sets its canonical, `alternates: { canonical: getPathname({ href: '/<name>', locale: await getLocale() }) }` (see `src/app/[locale]/sources/page.tsx`);
   - gets a line in `src/app/sitemap.ts`, unless each reader sees their own content there: then `robots: { index: false }` instead (see `src/app/[locale]/tracking/page.tsx`).

   Don't set `openGraph` in a page: it replaces the layout's whole object, image included.

4. **Runtime data and Suspense.** With Cache Components, the page is prerendered unless something stops it:
   - A Client Component that calls `useSearchParams`, reads `localStorage`, or calls `Date.now()` or `new Date()` while rendering goes inside `<Suspense>` with a stable fallback. See `JobBoard` in `src/app/[locale]/page.tsx`.
   - A Server Component that reads `cookies()`, `headers()`, `searchParams` or the database without `use cache` also goes inside `<Suspense>`.
   - `pnpm build` fails when a boundary is missing.

5. **Link.** Page links live in `SiteNav` (`src/components/layout/site-nav.tsx`, in the header next to the language switcher): `Link` from `@i18n/navigation`, `aria-current="page"` on the current one, and labels under `Header` in both catalogs. The header is tight at 320 px (logo, page link, EN ES and the theme button, with only about 5 px to spare in Spanish): a long label gets a short visible version below `sm`, with the full one kept as the accessible name (see `Header.ai` and `Header.aiShort`). A new header link needs room made for it; measure at 320 px in both locales.

6. **Components.** Put them in `src/components/<name>.tsx`, composed from `src/components/ui` (shadcn on Base UI) first. Imports use `@components/…`, `@lib/…` and `@hooks/…`, never `@/…`. Conditional JSX in Client Components uses `Render` (`src/components/render.tsx`), and values are chosen with `if` blocks, not ternaries.

7. **Footer.** Render `<SiteFooter />` (`src/components/layout/site-footer.tsx`) after the `<main>`, in a fragment, as `src/app/[locale]/ai/page.tsx` does. A page with a list that loads without end never reaches its end: it renders `FloatingFooter` instead, a bar shown while the top of the page is on screen (see `JobBoard`).

## An API route

Route Handlers live outside the locale: `src/app/api/<name>/route.ts`. `src/proxy.ts` skips `/api`, so they have no locale and return data, not copy.

- Export only HTTP methods (`GET`, …) and Next's route config. Next rejects other exports in a `route.ts`, so shared constants go in `src/lib/` (as `CACHE_CONTROL` in `src/lib/server/jobs.ts`).
- Validate the input with a Zod schema in `src/lib/schemas/` (one file per shape, such as `jobs-query.ts`), and validate database rows before returning them.
- Put the query in `src/lib/` and pass it the client as a parameter, so a test can hand it a fake one. `src/lib/server/supabase.ts` is `server-only`, and tsx cannot import it (see `src/lib/server/jobs.test.ts`).
- Set `Cache-Control` on purpose: public data gets `CACHE_CONTROL`; anything per-user gets `PRIVATE` (`src/lib/server/session.ts`) on every answer, errors included.
- A route for the signed-in reader gets its client from `sessionDb()` (`src/lib/server/supabase.ts`) and the reader from `readUser()`. Never use the Supabase secret key in the web app, and never log an email, a token or a cookie. If the route stores something new about the reader, update `/privacidad`.
- An upstream failure returns `502 {"error":"upstream"}` and logs the error without keys.

## Removing a route

Delete its folder, its catalog namespace in both files, its nav link, its lines in `src/app/sitemap.ts` and `src/i18n/routing.ts`, and its tests.

## Check

```sh
pnpm test                 # tsx --test: logic and query builders
pnpm typecheck            # catalog keys missing from en.json, wrong types
pnpm lint
pnpm build                # Suspense boundaries; the route table shows ○ static, ◐ partial, ƒ dynamic
```

Then open the page in both languages (see the `visual-check` skill). For anything interactive, run the `a11y-review` skill.
