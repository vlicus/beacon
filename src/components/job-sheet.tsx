"use client";

import { useLocale, useTranslations } from "next-intl";
import { ExternalLinkIcon } from "lucide-react";
import { JobMeta } from "@components/job-meta";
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

/** The job's title, which opens its details in a side sheet. */
export function JobSheet({ job, selectedTechs }: { job: Job; selectedTechs: string[] }) {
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
          <SheetDescription>{job.company}</SheetDescription>
        </SheetHeader>

        <div className="grid gap-5 px-4 pb-8">
          <div className="grid gap-1">
            <JobMeta job={job} selectedTechs={selectedTechs} full />
            <p className="pt-1 text-sm text-muted-foreground">{t("published", { date: published })}</p>
          </div>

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
