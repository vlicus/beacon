---
name: visual-check
description: Use after changing anything visible (layout, spacing, colours, a component, copy that can wrap) to look at the result in a browser across both themes, four widths and the three locales before calling it done. Also use when asked to check, compare or measure how a page looks.
---

# Visual check (themes × widths × locales)

`pnpm test`, `pnpm lint` and `pnpm typecheck` say nothing about how a page looks. A visible change is not done until it has been seen in the browser. This skill is the matrix to cover and how to reach each cell.

## The matrix

| Axis | Values | How to set it |
| --- | --- | --- |
| Theme | light, dark | emulate `prefers-color-scheme`, or click the theme button (see below) |
| Width | 1440, 820, 390, 320 px | the browser viewport |
| Locale | es, en, ca | open `/es/…`, `/en/…` or `/ca/…`: the proxy stores the `NEXT_LOCALE` cookie (`/es/…` only over another language's) and redirects to the bare URL |

Not every change needs all 24 cells. Cover what the change can affect:

- **Layout or spacing**: every width, one theme, `es` and `ca` (their copy is usually the longest).
- **Colour, border, shadow, background**: both themes, one width.
- **Copy**: every locale at 390 and 1440 px, to catch wrapping and overflow.
- **A new component**: everything.

The only breakpoint Beacon's own components use is `sm` (640 px). Below it, the job Sheet takes the full width. `md` (768 px) only changes the input font size (shadcn's `md:text-sm`).

The search form keeps the search box on its own row. Below it the filters sit in two rows, each wrapping with `flex-wrap`, not at a breakpoint: where (País, Provincia, Modalidad; with a Latin American country the last two stay, disabled, at "Solo en España" and "Remoto") and what (Tecnologías, Nivel, Publicada, Salario). At 1440 px each is one line; at 820 px the salary select drops to a line of its own; below 640 px only the country stays in sight, next to a "Filtros" button that unfolds the rest, one per line.

## States of the job list

The home page (`/[locale]`) shows data from Supabase, so `.env` needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (it reads only, with RLS). Each state has its own way in:

| State | How to reach it |
| --- | --- |
| Loading (skeleton) | delay `/api/jobs` with `page.route`, then change a filter |
| Results | `/es` |
| End of the list | `/es?tech=elixir` (a single page), or scroll to the end |
| Filters set | `/es?tech=react,typescript&level=SENIOR&salary=50000` (chips, a pressed level, the salary note) |
| Empty | `/es?q=zzqqxx` |
| Error | `page.route("**/api/jobs**", (r) => r.fulfill({ status: 502 }))`, then change a filter |
| Job details | click a job title; wait about 300 ms for the Sheet's slide-in before a screenshot |
| Not found | any address with no page, `/no-existe` |
| Tour offer | clear `localStorage` `beacon:tour` and `beacon:tracked`, then `/` with no filter but the country |
| Tour | `/?tour=1`, then Next for each of the five steps |

The server renders the first page of jobs for the URL's filters, so a page load never calls `/api/jobs` and the HTML already holds the list. After that the browser loads the next pages and every filter change through `/api/jobs`; the skeleton and the error only show there.

## States of the tracking page

With the accounts off (the default), fill `localStorage` `beacon:tracked` with a list of `TrackedJob` (`src/lib/schemas/tracking.ts`). With them on (`NEXT_PUBLIC_ACCOUNTS=true`), it still needs no real account: mock `**/api/tracking` with `page.route` (GET answers `{ email, jobs }`, see `src/lib/schemas/tracking.ts`) and set the cookie `BEACON_SESSION=1`:

| State | How to reach it |
| --- | --- |
| Signed out | no cookie; add `?error=login` for the alert |
| Empty / with jobs | the cookie, and the mock's `jobs` |
| A change that fails | answer 502 to anything but GET |
| Marked job on the home page | open a job with the Sheet's button, no cookie |

A job opened from the Sheet leaves the page in the background: call `page.bringToFront()` before going on, or the Sheet's closing animation never ends.

## How to reach each cell

The dev server is `pnpm dev` on `http://localhost:3000` (or the port you gave with `--port`). Check whether one is already running before starting another one, and stop only the ones you started.

**Driving a browser.** If no browser tool is connected, use `playwright-core` with the installed Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`). Install it outside the repo, in a temp folder, and run the script from there:

```js
import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
await page.goto("http://localhost:3000/es");
await page.getByRole("status").filter({ hasText: "Mostrando" }).waitFor();
await page.screenshot({ path: "es-390-dark.png" });
```

After a client-side navigation (a link, or the language switcher), Next keeps the previous page in the DOM, hidden with `display: none` by React's `<Activity>`. A CSS locator then counts both pages: add `:visible` (`page.locator("[data-slot=combobox-chip]:visible")`) or use `getByRole`, which skips hidden content.

**Theme.** The `dark` variant in `src/app/globals.css` follows `<html data-theme>`, which next-themes (`ThemeProvider` in the locale layout) sets before the first paint: the choice saved by the header's theme button (`localStorage.theme`), else the system's `prefers-color-scheme`. In a fresh Playwright context nothing is saved, so set `colorScheme: "dark"` or `"light"` on the context, or call `page.emulateMedia({ colorScheme })`; the page follows a change live. A saved choice wins over the system: clear it with `localStorage.removeItem("theme")`. In a desktop browser, use the button, or DevTools → Rendering → "Emulate CSS media feature prefers-color-scheme" with nothing saved.

**Widths.** A Playwright viewport is a real viewport, so any width works. In a desktop window that cannot go below about 500 px, load the page inside a fixed-width iframe instead:

```js
const frame = document.createElement("iframe");
frame.src = location.pathname + location.search;
frame.style.cssText = "position:fixed;inset:0 auto 0 0;width:390px;height:100vh;z-index:9999;border:0;background:#fff";
document.body.append(frame);
```

Read measurements from `frame.contentDocument`, and remove the iframe afterwards.

**Measuring instead of eyeballing.** When the question is "does it move", "is it aligned" or "does it overflow", compare numbers:

```js
const box = (selector) => document.querySelector(selector).getBoundingClientRect();
const overflow = document.documentElement.scrollWidth - innerWidth; // > 0 means horizontal scroll
```

Take the value before and after the interaction (or on each page) and report the numbers.

## What to look for

- Text that overflows its box, is cut off, or wraps into a single orphaned word. Job titles and company names come from the sources and can be long.
- Anything wider than the viewport at 320 px (horizontal scroll).
- Colours that do not follow the theme. The semantic classes (`text-primary`, `text-muted-foreground`, `bg-destructive`, `border-border`) switch through the CSS variables in `globals.css`. A palette class (`text-cyan-300`) or a literal hex does not, and needs a `dark:` counterpart.
- The primary colour changes with the theme: blue `#1d4ed8` in light, cyan `#06b6d4` in dark. Anything in `text-primary`, such as the date of a job from the last 24 hours, must read well in both.
- Layout shift when something finishes loading: the skeleton is replaced by the list, and the source status fills its reserved line.
- Hover and focus states: tab to the element and check that the focus ring is visible in both themes.
- With "reduce motion" on (`reducedMotion: "reduce"` in Playwright), the skeleton does not pulse, the Sheet does not slide, and nothing stays invisible at its animation start state.
- The round "N" button in the bottom-left corner is the Next.js dev indicator, not part of the page.

## Report

Say which cells were checked and which were not, with the measurement or screenshot that backs each claim. "Checked at 1440 px in dark, en; not checked on mobile or in light" is a complete report. "Looks good" is not.
