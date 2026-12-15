import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "es"],
  defaultLocale: "en",
  // URLs carry no locale: the proxy reads it from the cookie (else Accept-Language) and rewrites to the prerendered /en or /es page.
  localePrefix: "never",
  // A year, so the choice is remembered like localStorage would; next-intl's default is a session cookie.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

/** Each language named in itself, for the language switcher. */
export const LOCALE_NAMES: Record<(typeof routing.locales)[number], string> = {
  en: "English",
  es: "Español",
};
