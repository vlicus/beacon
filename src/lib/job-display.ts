import type { Job } from "@lib/schemas";
import { TECHNOLOGIES, type TechId } from "@lib/technologies";

/** Every job comes from Himalayas' search for jobs open to Spain, so Spain leads a long country list. */
const HOME_COUNTRY = "Spain";

const isTechId = (id: string): id is TechId => Object.hasOwn(TECHNOLOGIES, id);

/** The technologies a card shows: the searched ones first, in the job's order, then the rest up to `max`. */
export function cardTechs(jobTechs: string[], selected: string[], max = 5) {
  const toItem = (id: string, isSelected: boolean) => {
    // A row ingested before an id left the dictionary still shows it, as its id.
    let label = id;
    if (isTechId(id)) label = TECHNOLOGIES[id].label;
    return { id, label, selected: isSelected };
  };
  const picked = jobTechs.filter((id) => selected.includes(id)).map((id) => toItem(id, true));
  const rest = jobTechs.filter((id) => !selected.includes(id)).map((id) => toItem(id, false));
  return [...picked, ...rest.slice(0, Math.max(0, max - picked.length))];
}

/** The first `max` places a job is open to, and how many more. Null: open to anywhere. */
export function shortLocation(location: string | null, max = 3) {
  if (!location) return null;
  // The scraper joins with "; " because some names hold a comma ("Palestine, State of").
  const places = location.split("; ");
  const home = places.indexOf(HOME_COUNTRY);
  if (home > 0) places.unshift(...places.splice(home, 1));
  const names = places.slice(0, max);
  return { names, more: places.length - names.length };
}

/** The yearly salary in the job's own currency ("$60,000–$80,000"), or null if the job gives none. */
export function formatSalary(
  { salary_min, salary_max, salary_currency }: Pick<Job, "salary_min" | "salary_max" | "salary_currency">,
  locale: string,
) {
  const low = salary_min ?? salary_max;
  const high = salary_max ?? salary_min;
  if (!salary_currency || low === null || high === null) return null;
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: salary_currency, maximumFractionDigits: 0 });
  if (low === high) return money.format(low);
  return money.formatRange(low, high);
}
