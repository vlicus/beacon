---
name: new-route
description: Use when adding a new page or route to the app, renaming or removing one, or when a page is missing its title, description, nav link or smoke-test entry. Lists every file a route touches so none is left half done.
---

# Adding a route

A page is spread over seven places. Missing one does not break the build: it leaves a page with the wrong title, no translation, or no test. Do them in this order.

## Checklist

1. **Route file**: `app/routes/<name>.tsx`. Copy the shape of `app/routes/about.tsx`:

   ```tsx
   export const Route = createFileRoute('/<name>')({
   	validateSearch: validateRootSearch,
   	loaderDeps: ({ search }) => ({ lang: search.lang }),
   	loader: ({ deps }) => deps.lang ?? defaultLocale,
   	head: ({ loaderData }) => createPageHead(loaderData ?? defaultLocale, '/<name>', '<pageKey>'),
   	component: NamePage
   })
   ```

   The component wraps its content in `<Page className='max-w-6xl gap-16'>` from `@components/page-shell`, which provides the `<main id='main-content'>` the skip link targets. Never edit `app/routeTree.gen.ts`: the dev server and the build regenerate it.

2. **Page key**: add `<pageKey>` to the `PageKey` type and to `pageKeyByPath` in `app/lib/metadata.ts`.

3. **Metadata copy**: `metadata.pages.<pageKey>.title` and `.description` in `app/messages/en.json`, `ca.json` and `es.json`. See the `i18n` skill for the catalog rules.

4. **Page copy**: a top-level namespace named after the page in the three catalogs. No hardcoded text in the components, `aria-label` and `alt` included.

5. **Navigation** (only if the page should be linked):
   - `SITE_NAV_ITEMS` in `app/lib/constants.ts`
   - `nav.items.<labelKey>` in the three catalogs
   - an icon for that key in `navIcons` in `app/components/site-header.tsx`

   The same list feeds the header pill and the mobile bottom dock. The dock has room for about five items at 320 px: check it when adding one.

6. **Smoke test**: add `'/<name>': '<pageKey>'` to `routePageKeys` in `scripts/smoke-routes.mjs`.

7. **Page components**: `app/components/<name>/`, composed from `app/components/ui` first. Use the `app-panel` utility for cards.

## Hiding or removing a route

- **Hide** means comment the nav item out in place with a `shortcut:` note that says how to bring it back. The route file, its copy and its smoke entry stay, so the URL still answers.
- **Remove** means undoing all seven steps, including the catalog keys in the three locales.

## Check

```sh
pnpm typecheck   # missing catalog keys in ca/es, wrong page key
pnpm lint
pnpm smoke       # status, title and description of every route in every locale
```

Then open the page in the browser in the three locales (see the `visual-check` skill), and confirm the header link shows as active on it.
