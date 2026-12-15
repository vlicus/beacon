import assert from "node:assert/strict";
import { test } from "node:test";
import { cardTechs, formatSalary, shortLocation } from "@lib/job-display";

test("cardTechs puts the searched technologies first, in the job's order, then fills up to five", () => {
  const techs = cardTechs(["go", "react", "typescript", "docker", "aws", "kafka"], ["typescript", "react"]);
  assert.deepEqual(
    techs.map(({ id, selected }) => [id, selected]),
    [
      ["react", true],
      ["typescript", true],
      ["go", false],
      ["docker", false],
      ["aws", false],
    ],
  );
  assert.equal(techs[0].label, "React");
});

test("cardTechs shows an id the dictionary no longer has as it is", () => {
  assert.deepEqual(cardTechs(["retirada"], []), [{ id: "retirada", label: "retirada", selected: false }]);
});

test("shortLocation: null means anywhere", () => {
  assert.equal(shortLocation(null), null);
});

test("shortLocation keeps the first three places and counts the rest", () => {
  assert.deepEqual(shortLocation("Spain; Portugal; France; Germany"), {
    names: ["Spain", "Portugal", "France"],
    more: 1,
  });
});

test("shortLocation keeps a name with a comma whole and puts Spain first", () => {
  assert.deepEqual(shortLocation("Albania; Palestine, State of; Andorra; Spain; Zambia"), {
    names: ["Spain", "Albania", "Palestine, State of"],
    more: 2,
  });
});

test("formatSalary: no currency, no salary", () => {
  assert.equal(formatSalary({ salary_min: 60_000, salary_max: 80_000, salary_currency: null }, "en"), null);
  assert.equal(formatSalary({ salary_min: null, salary_max: null, salary_currency: "EUR" }, "en"), null);
});

test("formatSalary shows a range in the job's own currency", () => {
  const text = formatSalary({ salary_min: 60_000, salary_max: 80_000, salary_currency: "USD" }, "en");
  assert.ok(text?.includes("60,000") && text.includes("80,000"), text ?? "null");
});

test("formatSalary shows one amount when the range is a single figure", () => {
  const text = formatSalary({ salary_min: 50_000, salary_max: 50_000, salary_currency: "EUR" }, "es");
  assert.ok(text?.includes("50.000") && !/[–-]/.test(text), text ?? "null");
});
