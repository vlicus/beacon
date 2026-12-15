"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@i18n/navigation";

/** The site's page links. On phones the link shows a short label; its accessible name stays the full one. */
export function SiteNav() {
  const t = useTranslations("Header");
  const pathname = usePathname();

  let current: "page" | undefined;
  if (pathname === "/ai") current = "page";

  return (
    <nav aria-label={t("mainNav")} className="text-sm">
      <Link
        href="/ai"
        aria-current={current}
        className="rounded-md px-2 py-1 font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:underline-offset-4"
      >
        <span aria-hidden className="sm:hidden">
          {t("aiShort")}
        </span>
        <span className="max-sm:sr-only">{t("ai")}</span>
      </Link>
    </nav>
  );
}
