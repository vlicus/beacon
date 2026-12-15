import assert from "node:assert/strict";
import { test } from "node:test";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { aiPromptValues } from "@lib/ai-prompt";
import { JobsQuerySchema, paramsToQuery } from "@lib/schemas";
import { TECH_IDS } from "@lib/technologies";

test("aiPromptValues gives the page URL, every technology id and the levels", () => {
  assert.deepEqual(aiPromptValues("https://x.test", "es"), {
    baseUrl: "https://x.test/es",
    techIds: TECH_IDS.join(", "),
    levels: "JUNIOR, MID, SENIOR, LEAD",
  });
});

for (const [locale, messages] of [
  ["en", en],
  ["es", es],
] as const) {
  test(`the ${locale} prompt has every value and an example URL that Beacon reads whole`, () => {
    for (const name of ["{baseUrl}", "{techIds}", "{levels}"]) assert.ok(messages.AiPage.prompt.includes(name), name);

    // Formatting it also catches ICU syntax errors in the long text.
    const values = aiPromptValues("https://x.test", locale);
    const prompt = createTranslator({ locale, messages, namespace: "AiPage" })("prompt", values);
    const example = `${values.baseUrl}?tech=react,typescript&level=SENIOR&salary=50000`;
    assert.ok(prompt.includes(example), "the example URL");
    assert.ok(prompt.includes(values.techIds), "the technology ids");

    const query = JobsQuerySchema.parse(paramsToQuery(new URL(example).searchParams));
    assert.deepEqual([query.tech, query.level, query.salary], [["react", "typescript"], ["SENIOR"], 50_000]);
  });
}
