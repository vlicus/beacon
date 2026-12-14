import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { AiProvider } from "@lib/schemas";

/** A cheap model per provider; the user can choose another one. */
export const DEFAULT_MODELS: Record<AiProvider, string> = {
  anthropic: "claude-haiku-5-5",
  openai: "gpt-5.4-mini",
  google: "gemini-3.5-flash-lite",
};

/** A model the browser calls directly with the user's own key, so the key never reaches our server. */
export function createModel(provider: AiProvider, apiKey: string, modelId: string) {
  if (provider === "anthropic") {
    // Anthropic refuses browser (CORS) requests unless the caller opts in with this header.
    const anthropic = createAnthropic({
      apiKey,
      headers: { "anthropic-dangerous-direct-browser-access": "true" },
    });
    return anthropic(modelId);
  }
  if (provider === "openai") return createOpenAI({ apiKey })(modelId);
  return createGoogle({ apiKey })(modelId);
}
