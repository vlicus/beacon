---
name: a11y-review
description: Use when adding or changing an interactive or animated component (links, buttons, menus, accordions, tooltips, images, hover effects), when reviewing a component for accessibility, or when asked about keyboard, screen-reader, contrast or reduced-motion behaviour.
---

# Accessibility review

The rules this project already follows, as a checklist to run against a new or changed component. Each one names where the existing code does it, so there is a pattern to copy.

## Keyboard

- Everything clickable is a real `<a>`, `<button>` or a Radix primitive from `app/components/ui`. No `onClick` on a `div` or `span`.
- Tab to the element: a focus ring must be visible on both themes. Use `focus-visible:` (as in `ui/accordion.tsx`), never `outline-none` on its own.
- React to keyboard focus on a container with `has-focus-visible:`, not `focus-within:`. The header uses it to reappear when a link inside is tabbed to; `focus-within:` also fires on mouse clicks and keeps it stuck open.
- Keep Radix's built-in behaviour (arrow keys, Escape, focus return). Do not replace a primitive with a hand-made version to get a look.
- Plain text is not a control: no `cursor-pointer` or hover style on something that does nothing.

## Names and text

- Every `aria-label`, `alt` and `title` comes from the message catalogs in the three locales. See the `i18n` skill.
- An icon-only control has an `aria-label`. A label hidden at some widths uses `sr-only` (the header's source button uses `max-xl:sr-only`), not `hidden`, so it is still announced.
- A link that opens a new tab says so in its accessible name with `common.newTabSuffix`, and carries `rel='noopener noreferrer'` (see `site-footer.tsx`).
- Decorative elements (glows, grid overlays, corner brackets, the brand watermark) have `aria-hidden`. An image that carries meaning has a translated `alt`.
- Headings follow the page order: one `h1` per page, cards use `h2`.

## Motion

- New animation only runs without "reduce motion": `motion-safe:` on utilities, or `@media (prefers-reduced-motion: no-preference)` inside a custom `@utility` in `app/styles/global.css` (see `app-scan-once`).
- The resting state must be the finished state. If an element starts at `opacity-0` and the animation is what reveals it, a visitor with reduced motion never sees it.
- Opening or closing something should not push the content below it around. The about accordion reserves the height of its tallest state for this reason.

## Colour and themes

- Check contrast in both themes. Palette classes invert through the CSS variables in light mode; literal `rgba(...)` or hex values do not and need a `light:` counterpart.
- State is never shown by colour alone: the active nav link changes border and background, and sets `aria-current`.

## Structure

- The page content sits in `<main id='main-content'>` (the `Page` shell provides it), which is the target of the skip link in `app/routes/__root.tsx`.
- `<html lang>` follows the locale. Do not hardcode a language anywhere else.
- Icon-only controls are at least 44 px (`size-11`, as the header's CV button), so they can be hit on a phone.

## How to check

1. Tab through the page from the address bar: order is logical, focus is always visible, nothing is unreachable, nothing traps focus.
2. Operate the component with Enter, Space, the arrow keys and Escape.
3. Turn on "reduce motion" in the OS (or emulate it in DevTools, Rendering panel) and reload.
4. Switch the theme and look again (see the `visual-check` skill).
5. Read the accessibility tree of the component in DevTools: each control has a role and a name in the page's language.

Report what was checked and what was not. An automated audit (Lighthouse, axe) is a useful extra, but it does not replace steps 1 to 3.
