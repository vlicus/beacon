---
name: visual-check
description: Use after changing anything visible (layout, spacing, colours, a component, copy that can wrap) to look at the result in a browser across both themes, four widths and three locales before calling it done. Also use when asked to check, compare or measure how a page looks.
---

# Visual check (themes × widths × locales)

`pnpm typecheck`, `pnpm lint` and `pnpm smoke` say nothing about how a page looks. A visible change is not done until it has been seen in the browser. This skill is the matrix to cover and how to reach each cell.

## The matrix

| Axis | Values | How to set it |
| --- | --- | --- |
| Theme | dark, light | the `theme` cookie (see below) |
| Width | 1440, 820, 390, 320 px | browser window, or an iframe for the narrow ones |
| Locale | en, es, ca | `?lang=es`, `?lang=ca`; `en` has no param |

Not every change needs all 24 cells. Cover what the change can affect:

- **Layout or spacing**: every width, one theme, the locale with the longest copy (usually `es` or `ca`).
- **Colour, border, shadow, background**: both themes, one width.
- **Copy**: all three locales at 390 and 1440 px, to catch wrapping and overflow.
- **A new component**: everything.

The breakpoints that change the layout are `sm` (640 px) and `lg` (1024 px): the header splits into two pills at `lg`, and below it the bottom dock replaces the nav links.

## How to reach each cell

The dev server is `pnpm dev` on `http://localhost:3002`. Check whether it is already running before starting another one.

**Theme.** The server reads the `theme` cookie and puts the class on `<html>`, so set the cookie and reload; toggling a class by hand skips the server render and the themed favicon.

```js
document.cookie = 'theme=light; path=/'
location.reload()
```

Put the cookie back to what it was when you finish. With no cookie the page follows the browser's colour scheme.

**Narrow widths.** Resizing the window is unreliable (browsers refuse to go below about 500 px, and headless Chrome clips instead of reflowing). Load the page inside a fixed-width iframe instead, which gives a real viewport of that width:

```js
const frame = document.createElement('iframe')
frame.src = location.pathname + location.search
frame.style.cssText = 'position:fixed;inset:0 auto 0 0;width:390px;height:100vh;z-index:9999;border:0;background:#000'
document.body.append(frame)
```

Read measurements from `frame.contentDocument`, and remove the iframe afterwards.

**Measuring instead of eyeballing.** When the question is "does it move" or "are these aligned", compare numbers:

```js
const box = selector => document.querySelector(selector).getBoundingClientRect()
```

Take the value before and after the interaction (or on each page) and report the numbers.

## What to look for

- Text that overflows its box, is cut off, or wraps into a single orphaned word.
- Anything wider than the viewport at 320 px (horizontal scroll).
- Light theme: palette classes (`bg-slate-950/55`, `text-cyan-300`) invert on their own, literal `rgba(...)` and hex values do not. A new literal colour needs a `light:` counterpart.
- Content hidden behind the sticky header or the bottom dock.
- Layout shift when something opens, closes or finishes loading.
- Hover and focus states: tab to the element and check the focus ring is visible on both themes.
- With "reduce motion" on, nothing animates and nothing is left invisible at its animation start state.

## Report

Say which cells were checked and which were not, with the measurement or screenshot that backs each claim. "Checked at 1440 px in dark, en; not checked on mobile or in light" is a complete report. "Looks good" is not.
