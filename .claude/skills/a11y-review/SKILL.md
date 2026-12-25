---
name: a11y-review
description: Use when adding or changing an interactive or animated component (links, buttons, menus, dialogs, sheets, selects, switches, infinite lists, hover effects), when reviewing a component for accessibility, or when asked about keyboard, screen-reader, contrast or reduced-motion behaviour.
---

# Accessibility review

The rules this project already follows, as a checklist to run against a new or changed component. Each one names where the existing code does it, so there is a pattern to copy. The UI primitives are shadcn components built on Base UI (`@base-ui/react`), in `src/components/ui`.

## Keyboard

- Everything clickable is a real `<a>`, a `<button>` or a Base UI primitive from `src/components/ui`. No `onClick` on a `div` or `span`. A job title, for example, is the Sheet's trigger, which is a button (`job-sheet.tsx`).
- Tab to the element: a focus ring must be visible in both themes. Write `outline-none` only together with `focus-visible:ring-3 focus-visible:ring-ring/50`, as in `locale-switcher.tsx` and the job title in `job-sheet.tsx`.
- Keep Base UI's built-in behaviour: the Sheet and Dialog trap focus, close with Escape and return focus to their trigger; the Select moves with the arrow keys; the level ToggleGroup is one tab stop, with the arrow keys between levels and Space to press one; in the technology Combobox, Enter picks an option and Backspace removes the last chip. Do not replace a primitive with a hand-made version to get a look.
- A button that is disabled while it works keeps keyboard focus with `focusableWhenDisabled`, as "Cargar más" in `job-list.tsx` does. A plain `disabled` drops focus to `<body>`.
- Anything loaded on scroll also has a button. The infinite list's sentinel holds "Cargar más" (`job-list.tsx`), so the keyboard can always reach the next page.
- Plain text is not a control: no `cursor-pointer` or hover style on something that does nothing.
- An action that removes its own row moves the focus first to the heading of the group the row was in, or to the page's `h1` if the group went too (`tracking-board.tsx`).
- The tour (`product-tour.tsx`) is a popover that does not trap focus: each step focuses its Next button, Escape ends it, and the focus then goes to the filters box. Escape inside a job's Sheet closes only the Sheet.

## Names and text

- Every `aria-label`, `title` and `sr-only` text comes from `messages/en.json` and `messages/es.json` (`useTranslations` or `getTranslations`), with the key in both files. Examples: `Header.home` on the logo link, `Sources.label` on the source status list.
- Check that the name reaches the control. A `<Label htmlFor>` names an input or a Select trigger (`search-form.tsx`, `tech-filter.tsx`). A group has no input to point at: give it `aria-labelledby` on the visible label, as the level ToggleGroup in `search-form.tsx` does; Base UI's Switch (a `<span role="switch">`) needs the same. A Select trigger without a visible label gets an `aria-label`.
- A note that explains a control joins its name through `aria-describedby`, as the salary note does on the salary Select (`search-form.tsx`).
- An icon-only button inside a shadcn component may ship without a name: `ComboboxChip` takes `removeLabel` (`Jobs.removeTech`, "Quitar React").
- shadcn ships some screen-reader text in English. `SheetContent` takes `closeLabel={t("close")}`. `ui/dialog.tsx` still has a fixed "Close" and needs the same prop before the first Dialog is used.
- An icon-only control has an `aria-label`. A label hidden at some widths uses `sr-only`, not `hidden`, so it is still announced.
- A link that opens a new tab:
  - says so with a `sr-only` span that starts with a space: `<span className="sr-only"> {t("newTab")}</span>`;
  - carries `target="_blank" rel="noopener"`;
  - hides its icon with `aria-hidden` (see `job-card.tsx`).
- Decorative elements have `aria-hidden`: lucide icons, the status dots in `sources-status.tsx`, the skeleton rows in `job-list.tsx`.
- Headings follow the page order: one `h1` per page (`src/app/[locale]/page.tsx`), job cards use `h2`. The Sheet's title is an `h2` inside its dialog.
- A change the user did not see happen gets announced through `role="status"`: the list summary ("Mostrando 40 ofertas"), the empty state and the loading text in `job-list.tsx`. An error that needs action uses `Alert`, which is `role="alert"`, and offers a retry button.

## Motion

- Tailwind and tw-animate-css animations keep running with "reduce motion" on. A new animation or transition gets `motion-reduce:animate-none` or `motion-reduce:transition-none` (the skeleton in `job-list.tsx`, `SheetContent` in `job-sheet.tsx`), or runs only under `motion-safe:`.
- shadcn popups animate with `data-open:animate-in`, whose attribute selector outranks a plain `motion-reduce:animate-none`: there it needs the important modifier, `motion-reduce:animate-none!` (`ui/dialog.tsx`, `ui/combobox.tsx`, `ui/select.tsx`). Check it by reading `getComputedStyle(popup).animationName` with `reducedMotion: "reduce"`: it must be `none`.
- The resting state must be the finished state. If an element starts at `opacity-0` and the animation is what reveals it, a visitor with reduced motion never sees it.
- Loading something should not push the content around. The skeleton has the rhythm of the job rows, and the source status reserves one line (`min-h-5`).

## Colour and themes

- The theme is `<html data-theme>`: the header's theme button (`theme-toggle.tsx`, a toggle with `aria-pressed` named "Tema oscuro") saves a choice in `localStorage`, and with none saved the page follows the system. Colours go through the CSS variables in `src/app/globals.css`: use the semantic classes (`text-primary`, `text-muted-foreground`, `bg-destructive`, `border-border`). A palette class or a literal hex does not change with the theme and needs a `dark:` counterpart.
- Brand contrast:
  - In light, `--primary` is `#1d4ed8`, with white text at 6.7:1. The lighter logo blues (`#0284c7`, `#06b6d4`) stay decorative on white.
  - In dark, `--primary` is `#06b6d4`, with `#020617` text at 8.4:1.
- Controls and their states need 3:1 against what surrounds them (WCAG 1.4.11):
  - Control borders use `border-input`. shadcn ships `--input` at about 1.2:1 on white; `globals.css` raises it to 3.36:1 in light and 3.77:1 in dark, measured on Input, Select, the technology chips box and an unpressed level toggle. Use `border-input`, not `border-border`, for a new control's edge.
  - A pressed toggle in shadcn is `bg-muted`, about 1.1:1 on white. The level toggles in `search-form.tsx` fill the pressed state with the primary colour instead (6.7:1 light, 8.2:1 dark), like the searched technologies on a job card.
- State is never shown by colour alone:
  - The date of a fresh job is in the primary colour, and its text already says "hace 3 horas".
  - A failed source has a red dot and the word "falló".
  - The current language is underlined and sets `aria-current`.

## Structure

- Each page renders its own `<main>` (`src/app/[locale]/page.tsx`). There is no skip link yet; the header has four links and the theme button before the content.
- `<html lang>` follows the locale (`src/app/[locale]/layout.tsx`). Do not hardcode a language anywhere else. A link to another language carries its own `lang` and `hrefLang` (`locale-switcher.tsx`).
- Targets are at least 24×24 px (WCAG 2.5.8), and icon-only controls aim for 44 px on touch. A small control widens its hit area with an `after:` pseudo-element instead of growing: the 28 px close buttons of the Sheet and the Dialog reach 46 px with `after:absolute after:-inset-2.5` (the inset counts from inside the 1 px border). They also come first in the popup's DOM, so the tab order matches their place at the top, and the popup focuses them on open.

## How to check

1. Tab through the page from the address bar. On the home page the order is logo, "Usa Beacon con tu IA", EN, ES, the theme button, the Ofertas, Seguimiento, Aplicadas and Archivadas tabs, search box, Search, País, below 640 px the "Filtros" button (the six filters after it are reachable only while it is open), Provincia, Modalidad (outside Spain these two are disabled and Tab skips them), Tecnologías, Nivel, Publicada, Salario, the "Fuentes" link of the source status (to `/fuentes`), the footer bar (Seguimiento, Fuentes, Privacidad, Tour, email, its copy button, LinkedIn, GitHub: it comes before the list in the DOM, since the list loads without end), then each job's title and its "vía" link. Order is logical, focus is always visible, nothing is unreachable, and nothing traps focus except an open Sheet or Dialog.
2. Operate the component with Enter, Space, the arrow keys and Escape. For a Sheet: Enter on a title opens it, focus moves inside, Escape closes it and focus is back on the title.
3. Turn on "reduce motion": in the OS, in DevTools (Rendering panel), or with `reducedMotion: "reduce"` on a Playwright context. Reload.
4. Look at both themes (see the `visual-check` skill).
5. Read the accessibility tree: each control has a role and a name in the page's language. In Playwright, `page.getByRole("group", { name: "Nivel" })`, `page.getByRole("button", { name: "Quitar React" })` and similar locators fail when the name is missing, so they double as the check.

Report what was checked and what was not. An automated audit (Lighthouse, axe) is a useful extra, but it does not replace steps 1 to 3.
