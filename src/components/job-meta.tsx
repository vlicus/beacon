"use client";

import { useLocale, useTranslations } from "next-intl";
import Render from "@components/render";
import { Badge } from "@components/ui/badge";
import { cardTechs, formatSalary, shortLocation } from "@lib/job-display";
import type { Job } from "@lib/schemas";

/**
 * Where a job is open to, its salary and its badges (work mode, categories, levels, technologies).
 * The card shows a short version under the company; the Sheet, with `full`, every place and technology.
 */
export function JobMeta({ job, selectedTechs, full = false }: { job: Job; selectedTechs: string[]; full?: boolean }) {
  const t = useTranslations("Jobs");
  const locale = useLocale();

  let placesMax = 3;
  let techsMax = 5;
  if (full) {
    placesMax = Infinity;
    techsMax = Infinity;
  }

  const places = shortLocation(job.location, placesMax);
  let where = t("openToWorld");
  if (places) where = t("openTo", { places: places.names.join(", "), more: places.more });
  // The Sheet has the company in its header already.
  let line = `${job.company} · ${where}`;
  if (full) line = where;

  const salary = formatSalary(job, locale);

  let workMode;
  if (job.work_mode !== "UNKNOWN") workMode = t(`workMode.${job.work_mode}`);

  let categories = job.tags;
  if (categories.length === 0) categories = [t("uncategorized")];

  return (
    <>
      <p className="text-sm text-muted-foreground">{line}</p>
      <Render value={salary}>
        <Render.If>
          <p className="text-sm">{t("salaryPerYear", { salary: salary ?? "" })}</p>
        </Render.If>
      </Render>
      <ul className="flex flex-wrap gap-1.5 pt-1">
        <Render value={workMode}>
          <Render.If>
            <li>
              <Badge variant="secondary">{workMode}</Badge>
            </li>
          </Render.If>
        </Render>
        {categories.map((category) => (
          <li key={`category-${category}`}>
            <Badge variant="secondary">{category}</Badge>
          </li>
        ))}
        {job.levels.map((level) => (
          <li key={`level-${level}`}>
            <Badge variant="secondary">{t(`levels.${level}`)}</Badge>
          </li>
        ))}
        {cardTechs(job.technologies, selectedTechs, techsMax).map((tech) => {
          // A technology the reader searched for is filled with the brand colour; the rest are outlined.
          let variant: "default" | "outline" = "outline";
          if (tech.selected) variant = "default";
          return (
            <li key={`tech-${tech.id}`}>
              <Badge variant={variant}>{tech.label}</Badge>
            </li>
          );
        })}
      </ul>
    </>
  );
}
