"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@i18n/navigation";
import { LOCALE_NAMES, routing } from "@i18n/routing";

export function LocaleSwitcher() {
  const t = useTranslations("Header");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("language")} className="flex items-center gap-1 text-sm">
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          lang={locale}
          hrefLang={locale}
          aria-label={LOCALE_NAMES[locale]}
          aria-current={locale === current}
          className="rounded-md px-2 py-1 font-medium uppercase text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:text-foreground aria-[current=true]:underline aria-[current=true]:underline-offset-4"
        >
          {locale}
        </Link>
      ))}
    </nav>
  );
}
