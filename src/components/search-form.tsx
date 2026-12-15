"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { SearchIcon } from "lucide-react";
import Render from "@components/render";
import { TechFilter } from "@components/tech-filter";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import { Label } from "@components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@components/ui/toggle-group";
import { filtersToParams, type JobFilters } from "@lib/api";
import { LEVELS, SinceSchema } from "@lib/schemas";

/** Minimum yearly salary options, in EUR. */
const SALARY_STEPS = [30_000, 40_000, 50_000, 60_000, 80_000, 100_000];

/** The filters live in the URL: changing one pushes a history entry, and the list follows. */
export function SearchForm({ filters }: { filters: JobFilters }) {
  const t = useTranslations("Jobs");
  const format = useFormatter();
  const id = useId();
  const queryInput = useRef<HTMLInputElement>(null);

  // Back and forward change the URL without remounting the form, so keep the box in step.
  useEffect(() => {
    if (queryInput.current) queryInput.current.value = filters.q;
  }, [filters.q]);

  function apply(change: Partial<JobFilters>) {
    let url = window.location.pathname;
    const query = filtersToParams({ ...filters, ...change }).toString();
    if (query) url += `?${query}`;
    // Next keeps useSearchParams in step with pushState, without a server round trip.
    window.history.pushState(null, "", url);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  }

  const sinceItems = [
    { value: null, label: t("anyDate") },
    ...SinceSchema.options.map((since) => ({ value: since, label: t(`since.${since}`) })),
  ];

  // A URL (say, one an AI wrote) can ask for an amount between steps: list it so the select shows it.
  const salarySteps = [...SALARY_STEPS];
  if (filters.salary && !salarySteps.includes(filters.salary)) salarySteps.push(filters.salary);
  salarySteps.sort((a, b) => a - b);
  const salaryItems = [
    { value: null, label: t("anySalary") },
    ...salarySteps.map((amount) => ({
      value: amount,
      label: format.number(amount, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
    })),
  ];

  let salaryNote;
  if (filters.salary) salaryNote = `${id}-salary-note`;

  return (
    <form role="search" onSubmit={search} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-q`}>{t("searchLabel")}</Label>
        <div className="flex gap-2">
          <Input
            id={`${id}-q`}
            ref={queryInput}
            name="q"
            type="search"
            defaultValue={filters.q}
            maxLength={100}
            placeholder={t("searchPlaceholder")}
            enterKeyHint="search"
          />
          <Button type="submit">
            <SearchIcon aria-hidden />
            {t("searchButton")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <TechFilter value={filters.tech} onChange={(tech) => apply({ tech })} />

        <div className="grid gap-1.5">
          <span id={`${id}-level`} className="text-sm leading-none font-medium">
            {t("levelLabel")}
          </span>
          <ToggleGroup
            multiple
            aria-labelledby={`${id}-level`}
            variant="outline"
            spacing={0}
            value={filters.level}
            // The URL lists levels in seniority order, whatever order they were pressed in.
            onValueChange={(pressed) => apply({ level: LEVELS.filter((level) => pressed.includes(level)) })}
          >
            {LEVELS.map((level) => (
              <ToggleGroupItem
                key={level}
                value={level}
                // shadcn's pressed grey is about 1.1:1 on white; the brand fill matches the picked tech badges.
                className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90"
              >
                {t(`levels.${level}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-since`}>{t("sinceLabel")}</Label>
          <Select
            items={sinceItems}
            value={filters.since ?? null}
            onValueChange={(since) => apply({ since: since ?? undefined })}
          >
            <SelectTrigger id={`${id}-since`} className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sinceItems.map((item) => (
                <SelectItem key={item.label} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-salary`}>{t("salaryLabel")}</Label>
          <Select
            items={salaryItems}
            value={filters.salary ?? null}
            onValueChange={(salary) => apply({ salary: salary ?? undefined })}
          >
            <SelectTrigger id={`${id}-salary`} aria-describedby={salaryNote} className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {salaryItems.map((item) => (
                <SelectItem key={item.label} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Render value={filters.salary}>
        <Render.If>
          <p id={salaryNote} className="text-sm text-muted-foreground">
            {t("salaryNote")}
          </p>
        </Render.If>
      </Render>
    </form>
  );
}
