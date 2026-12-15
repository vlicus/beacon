"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@components/ui/combobox";
import { Label } from "@components/ui/label";
import { TECH_IDS, TECHNOLOGIES, type TechId } from "@lib/technologies";

const techLabel = (tech: TechId) => TECHNOLOGIES[tech].label;

/** The technologies the ingest detects, as removable chips. Typing filters the list by name. */
export function TechFilter({ value, onChange }: { value: TechId[]; onChange(ids: TechId[]): void }) {
  const t = useTranslations("Jobs");
  const id = useId();
  const anchor = useComboboxAnchor();

  // With chips in the box the input is narrow, and a placeholder there would be cut off.
  let placeholder: string | undefined;
  if (value.length === 0) placeholder = t("techPlaceholder");

  return (
    <div className="grid min-w-64 flex-1 gap-1.5">
      <Label htmlFor={id}>{t("techLabel")}</Label>
      <Combobox multiple items={TECH_IDS} value={value} onValueChange={onChange} itemToStringLabel={techLabel}>
        <ComboboxChips ref={anchor}>
          <ComboboxValue>
            {(selected: TechId[]) => (
              <>
                {selected.map((tech) => (
                  <ComboboxChip key={tech} removeLabel={t("removeTech", { tech: techLabel(tech) })}>
                    {techLabel(tech)}
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput id={id} placeholder={placeholder} />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>{t("techEmpty")}</ComboboxEmpty>
          <ComboboxList>
            {(tech: TechId) => (
              <ComboboxItem key={tech} value={tech}>
                {techLabel(tech)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
