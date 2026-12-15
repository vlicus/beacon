"use client";

import { useLocale, useTranslations } from "next-intl";
import { ExternalLinkIcon } from "lucide-react";
import Render from "@components/render";
import { Badge } from "@components/ui/badge";
import { buttonVariants } from "@components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@components/ui/sheet";
import type { Job } from "@lib/schemas";
import { SOURCES } from "@lib/sources";

/** "Company, Location", or just the company. */
export function companyLine(job: Job) {
  return [job.company, job.location].filter(Boolean).join(", ");
}

/** The job's title, which opens its details in a side sheet. */
export function JobSheet({ job }: { job: Job }) {
  const t = useTranslations("Jobs");
  const locale = useLocale();
  const source = SOURCES[job.source].label;
  // The browser's own Intl uses the reader's time zone; next-intl's would use the server's.
  const published = new Date(job.published_at).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" });

  return (
    <Sheet>
      <SheetTrigger className="cursor-pointer rounded-sm text-left underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
        {job.title}
      </SheetTrigger>
      <SheetContent
        closeLabel={t("close")}
        className="overflow-y-auto motion-reduce:transition-none data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="pr-12">
          <SheetTitle className="text-lg leading-snug text-pretty">{job.title}</SheetTitle>
          <SheetDescription>{companyLine(job)}</SheetDescription>
        </SheetHeader>

        <div className="grid gap-5 px-4 pb-8">
          <div className="grid gap-1 text-sm text-muted-foreground">
            <p>{t("published", { date: published })}</p>
            <Render value={job.salary}>
              <Render.If>
                <p>{t("salary", { salary: job.salary ?? "" })}</p>
              </Render.If>
            </Render>
          </div>

          <Render value={job.remote || job.tags.length > 0}>
            <Render.If>
              <ul className="flex flex-wrap gap-1.5">
                <Render value={job.remote}>
                  <Render.If>
                    <li>
                      <Badge variant="secondary">{t("remote")}</Badge>
                    </li>
                  </Render.If>
                </Render>
                {job.tags.map((tag, i) => (
                  <li key={i}>
                    <Badge variant="outline">{tag}</Badge>
                  </li>
                ))}
              </ul>
            </Render.If>
          </Render>

          <a href={job.url} target="_blank" rel="noopener" className={buttonVariants({ className: "w-fit" })}>
            {t("openJob", { source })}
            <ExternalLinkIcon aria-hidden />
            <span className="sr-only"> {t("newTab")}</span>
          </a>

          {/* html-to-text can leave runs of blank lines; one is enough between paragraphs. */}
          <div className="text-sm leading-relaxed whitespace-pre-line">{job.description.replace(/\n{3,}/g, "\n\n")}</div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
