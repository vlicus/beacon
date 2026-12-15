"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ExternalLinkIcon } from "lucide-react";
import { JobMeta } from "@components/job-meta";
import { JobSheet } from "@components/job-sheet";
import type { Job } from "@lib/schemas";
import { SOURCES } from "@lib/sources";
import { cn } from "@lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

/** `selectedTechs`: the technology filter, whose matches the card lists first and highlights. */
export function JobCard({ job, now, selectedTechs }: { job: Job; now: Date; selectedTechs: string[] }) {
  const t = useTranslations("Jobs");
  const format = useFormatter();
  const locale = useLocale();
  const published = new Date(job.published_at);

  // Jobs from the last 24 hours take the brand colour: freshness is what this list is about.
  let dateClass = "text-muted-foreground";
  if (now.getTime() - published.getTime() < DAY_MS) dateClass = "font-medium text-primary";

  return (
    <article className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[1fr_auto]">
      <div className="grid min-w-0 gap-1">
        <h2 className="text-base leading-snug font-medium text-pretty">
          <JobSheet job={job} selectedTechs={selectedTechs} />
        </h2>
        <JobMeta job={job} selectedTechs={selectedTechs} />
        <p className="pt-1 text-sm text-muted-foreground">
          <span>
            {t.rich("via", {
              source: SOURCES[job.source].label,
              link: (chunks) => (
                <a
                  href={job.url}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-0.5 rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {chunks}
                  <ExternalLinkIcon aria-hidden className="size-3" />
                  <span className="sr-only"> {t("newTab")}</span>
                </a>
              ),
            })}
          </span>
        </p>
      </div>
      {/* The browser's own Intl uses the reader's time zone; next-intl's would use the server's. */}
      <time
        dateTime={job.published_at}
        title={published.toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })}
        className={cn("text-sm tabular-nums sm:text-right", dateClass)}
      >
        {format.relativeTime(published, now)}
      </time>
    </article>
  );
}
