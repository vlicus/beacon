"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { SearchIcon } from "lucide-react";
import { Button } from "@components/ui/button";
import { Input } from "@components/ui/input";
import { Label } from "@components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/select";
import { Switch } from "@components/ui/switch";
import { filtersToParams, type JobFilters } from "@lib/api";
import { SOURCE_IDS, SOURCES } from "@lib/sources";

/** The filters live in the URL: changing one pushes a history entry, and the list follows. */
export function SearchForm({ filters }: { filters: JobFilters }) {
  const t = useTranslations("Jobs");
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

  const sourceItems = [
    { value: null, label: t("allSources") },
    ...SOURCE_IDS.map((source) => ({ value: source, label: SOURCES[source].label })),
  ];

  return (
    <form role="search" onSubmit={search} className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div className="grid min-w-64 flex-1 gap-1.5">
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

      <Select
        items={sourceItems}
        value={filters.source ?? null}
        onValueChange={(source) => apply({ source: source ?? undefined })}
      >
        <SelectTrigger aria-label={t("sourceLabel")} className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {sourceItems.map((item) => (
            <SelectItem key={item.label} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex h-8 items-center gap-2">
        <Switch
          id={`${id}-remote`}
          aria-labelledby={`${id}-remote-label`}
          // The default light track is about 1.2:1 on white; this grey keeps the off switch visible (4.7:1).
          className="data-unchecked:bg-muted-foreground"
          checked={filters.remote}
          onCheckedChange={(remote) => apply({ remote })}
        />
        <Label id={`${id}-remote-label`} htmlFor={`${id}-remote`}>
          {t("remoteOnly")}
        </Label>
      </div>
    </form>
  );
}
