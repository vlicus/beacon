import { LEVELS } from "@lib/schemas";
import { TECH_IDS } from "@lib/technologies";

/** The values the AiPage.prompt message needs: the page to link to and the only ids the AI may use. */
export function aiPromptValues(origin: string) {
  // No locale in the link: the reader's browser keeps their language in a cookie.
  return { baseUrl: `${origin}/`, techIds: TECH_IDS.join(", "), levels: LEVELS.join(", ") };
}
