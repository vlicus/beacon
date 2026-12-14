"use client";

import { useId, useState, type FormEvent } from "react";
import {
  APICallError,
  generateText,
  NoObjectGeneratedError,
  Output,
  type LanguageModelUsage,
} from "ai";
import Render from "@components/render";
import { Badge } from "@components/ui/badge";
import { Button } from "@components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@components/ui/card";
import { Input } from "@components/ui/input";
import { Label } from "@components/ui/label";
import { createModel, DEFAULT_MODELS } from "@lib/ai";
import { CvAnalysisSchema, type AiProvider } from "@lib/schemas";

const PROVIDER_NAMES: Record<AiProvider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
};

// A tiny CV and job: enough to exercise the real analysis schema for a few hundred tokens.
const INSTRUCTIONS =
  "You assess how well a CV fits a job. Answer in Spanish. At most 5 short items per list.";
const PROMPT = `CV:
Frontend developer, 4 years with React and TypeScript, some Node.js. Spanish and English.

Job:
Senior Frontend Engineer, remote. React, TypeScript, Next.js and Playwright testing. 5+ years.`;

type CheckResult = { ok: boolean; ms: number; usage: string; detail: string };

export function ProviderCheck({ provider }: { provider: AiProvider }) {
  const id = useId();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read the fields before any await: React clears currentTarget once the handler yields.
    const form = new FormData(event.currentTarget);
    const apiKey = String(form.get("key")).trim();
    const modelId = String(form.get("model")).trim();

    setRunning(true);
    setResult(null);
    const started = performance.now();
    try {
      const response = await generateText({
        model: createModel(provider, apiKey, modelId),
        instructions: INSTRUCTIONS,
        prompt: PROMPT,
        output: Output.object({ schema: CvAnalysisSchema }),
        // Generous on purpose: reasoning models spend part of it thinking, and a cut-off reply would look like a failure.
        maxOutputTokens: 4000,
        // Show the first error as it is, without paying for retries.
        maxRetries: 0,
      });
      const warnings = (response.warnings ?? []).map((w) => `Aviso: ${JSON.stringify(w)}`);
      setResult({
        ok: true,
        ms: elapsedSince(started),
        usage: formatUsage(response.totalUsage),
        detail: [JSON.stringify(response.output, null, 2), ...warnings].join("\n\n"),
      });
    } catch (error) {
      setResult({ ok: false, ms: elapsedSince(started), usage: "", detail: describeError(error) });
    } finally {
      setRunning(false);
    }
  }

  let buttonText = "Probar";
  if (running) buttonText = "Probando…";
  let status = "Error";
  let statusVariant: "default" | "destructive" = "destructive";
  if (result?.ok) {
    status = "OK";
    statusVariant = "default";
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{PROVIDER_NAMES[provider]}</CardTitle>
        <CardDescription>
          La key no se guarda: solo viaja de tu navegador a {PROVIDER_NAMES[provider]}.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={check} className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-key`}>API key</Label>
            <Input
              id={`${id}-key`}
              name="key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-model`}>Modelo</Label>
            <Input
              id={`${id}-model`}
              name="model"
              defaultValue={DEFAULT_MODELS[provider]}
              spellCheck={false}
              required
            />
          </div>
          <Button type="submit" disabled={running}>
            {buttonText}
          </Button>
        </form>

        <div aria-live="polite">
          <Render value={result}>
            <Render.If>
              <div className="grid gap-2">
                <p className="flex items-center gap-2 text-sm">
                  <Badge variant={statusVariant}>{status}</Badge>
                  <span>{result?.ms} ms</span>
                </p>
                <Render value={result?.usage}>
                  <Render.If>
                    <p className="text-sm text-muted-foreground">{result?.usage}</p>
                  </Render.If>
                </Render>
                <pre
                  tabIndex={0}
                  aria-label={`Respuesta de ${PROVIDER_NAMES[provider]}`}
                  className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap"
                >
                  {result?.detail}
                </pre>
              </div>
            </Render.If>
          </Render>
        </div>
      </CardContent>
    </Card>
  );
}

function elapsedSince(started: number) {
  return Math.round(performance.now() - started);
}

function formatUsage(usage: LanguageModelUsage) {
  let output = `${usage.outputTokens ?? "?"} de salida`;
  const reasoning = usage.outputTokenDetails.reasoningTokens;
  if (reasoning) output += ` (${reasoning} razonando)`;

  const parts = [`${usage.inputTokens ?? "?"} de entrada`, output];
  const cached = usage.inputTokenDetails.cacheReadTokens;
  if (cached) parts.push(`${cached} de entrada en caché`);
  return `Tokens: ${parts.join(" · ")}`;
}

function describeError(error: unknown) {
  if (APICallError.isInstance(error)) {
    // No status code means the browser got no readable response: CORS or the network.
    const status = error.statusCode ?? "sin respuesta (¿CORS o red?)";
    return [`HTTP ${status}`, error.message, error.responseBody ?? ""].join("\n\n").trim();
  }
  if (NoObjectGeneratedError.isInstance(error)) {
    // The call went through, but the reply did not match the schema.
    return [error.message, String(error.cause ?? ""), error.text ?? ""].join("\n\n").trim();
  }
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}
