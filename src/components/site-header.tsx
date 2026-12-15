import { getTranslations } from "next-intl/server";
import { BeaconLogo } from "@components/beacon-logo";
import { LocaleSwitcher } from "@components/locale-switcher";
import { SiteNav } from "@components/site-nav";
import { Link } from "@i18n/navigation";

export async function SiteHeader() {
  const t = await getTranslations("Header");

  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
        <Link
          href="/"
          aria-label={t("home")}
          className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <BeaconLogo className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <SiteNav />
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
