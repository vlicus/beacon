---
name: i18n
description: Use when adding, editing, translating or debugging UI copy or page metadata in app/messages (en.json, ca.json, es.json), adding a locale, or touching the ?lang= locale handling in app/lib/i18n.tsx, locale.ts or messages.ts.
---

# Translations (in-house typed catalogs, no i18n library)

All copy lives in `app/messages/en.json`, `ca.json` and `es.json`: one nested catalog per locale, same keys in all three. There is no i18n library, and none should be added.

## How it works

- `app/lib/messages.ts` imports the three JSON files. `en.json` defines the `Messages` type, and `satisfies Record<Locale, typeof en>` makes `pnpm typecheck` fail when `ca` or `es` is missing a key that `en` has.
- `useTranslations()` returns the whole catalog object for the current locale. Read copy by property access, not by a `t('key')` call:
  `const { about } = useTranslations()` then `{about.title}`.
- Outside React (route `head()`, `app/lib/metadata.ts`) use `getMessages(locale)`.
- The locale comes from the `?lang=` query param (`en` is the default and has no param). `I18nProvider` in `app/lib/i18n.tsx` reads it; `setLocale` changes it with `router.navigate`. Locales and their labels are defined in `app/lib/locale.ts`.

## Rules

1. Every key goes in **en, ca and es** at the same nested path. Don't reorder or reformat unrelated keys (the files use tabs).
2. Values are plain strings or arrays of strings. There is no ICU, no plurals, no placeholders and no `@:` references. If copy needs a variable, split it into separate keys or ask before adding interpolation.
3. Write each locale naturally. Don't leave English text in `ca` or `es`.
4. No hardcoded user-facing text in components, including `aria-label`, `alt` and `title`.
5. Top-level namespaces are `metadata`, `common` (shared labels), `nav`, `footer`, `notFound`, then one per page: `home`, `about` and `projects`. Group a component's copy under its own object (`home.hero`, `about.ai`), not flat prefixed keys. Look for an existing key before adding one.
6. Only translatable text goes in the catalogs. Values that are the same in every language (URLs, email, names, tool lists) live in `app/lib/site.ts`.
7. `metadata.pages.<page>.title` and `.description` feed the route `head()` and are checked by `pnpm smoke`. A new route needs an entry there in all three locales, plus an entry in `routePageKeys` in `scripts/smoke-routes.mjs`.

## Check after editing

`pnpm typecheck` catches keys missing from `ca` or `es`, but not extra keys or keys present only there. This catches both directions (prints `problems 0` when clean):

```sh
node -e "
const L=['en','ca','es'],F={};
const flat=(o,p='',r={})=>{for(const k in o){const v=o[k],q=p?p+'.'+k:k;v&&typeof v==='object'&&!Array.isArray(v)?flat(v,q,r):r[q]=v}return r};
for(const l of L)F[l]=flat(JSON.parse(require('fs').readFileSync('app/messages/'+l+'.json','utf8')));
let bad=0;
for(const l of L){for(const k in F.en)if(!(k in F[l])){bad++;console.log('missing in',l,k)}
 for(const k in F[l])if(!(k in F.en)){bad++;console.log('extra in',l,k)}}
console.log('keys',Object.keys(F.en).length,'problems',bad)"
```

Run `pnpm smoke` when you changed anything under `metadata`.

## Adding a locale

1. Add it to `Locale`, `locales` and `localeOptions` in `app/lib/locale.ts`.
2. Create `app/messages/<locale>.json` with every key from `en.json`, and register it in `messageCatalogs` in `app/lib/messages.ts`.
3. Add it to `locales` in `scripts/smoke-routes.mjs`.
