"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Combobox } from "@components/ui/combobox";
import { Label } from "@components/ui/label";
import { TECH_IDS, TECHNOLOGIES, type TechId } from "@lib/technologies";

const techLabel = (tech: TechId) => TECHNOLOGIES[tech].label;

type Props = {
  value: TechId[];
  onChange(ids: TechId[]): void;
};

/** The technologies the ingest detects, as removable chips. Typing filters the list by name. */
export function TechFilter(context: Props) {
  const { value, onChange } = context;
  const t = useTranslations("Jobs");
  const id = useId();
  const anchor = Combobox.Hook();

  // With chips in the box the input is narrow, and a placeholder there would be cut off.
  let placeholder: string | undefined;
  if (value.length === 0) placeholder = t("techPlaceholder");

  return (
    <div className="grid min-w-64 flex-1 gap-1.5">
      <Label htmlFor={id}>{t("techLabel")}</Label>
      <Combobox
        multiple
        items={TECH_IDS}
        value={value}
        onValueChange={onChange}
        itemToStringLabel={techLabel}
      >
        <Combobox.Chips ref={anchor}>
          <Combobox.Value>
            {(selected: TechId[]) => (
              <>
                {selected.map((tech) => (
                  <Combobox.Chip
                    key={tech}
                    removeLabel={t("removeTech", { tech: techLabel(tech) })}
                  >
                    {techLabel(tech)}
                  </Combobox.Chip>
                ))}
                <Combobox.ChipsInput id={id} placeholder={placeholder} />
              </>
            )}
          </Combobox.Value>
        </Combobox.Chips>
        <Combobox.Content anchor={anchor}>
          <Combobox.Empty>{t("techEmpty")}</Combobox.Empty>
          <Combobox.List>
            {(tech: TechId) => (
              <Combobox.Item key={tech} value={tech}>
                {techLabel(tech)}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox>
    </div>
  );
}
