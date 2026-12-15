"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CopyIcon } from "lucide-react";
import { Button } from "@components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@components/ui/dialog";
import { aiPromptValues } from "@lib/ai-prompt";

type CopyState = "IDLE" | "COPIED" | "FAILED";

/** Shows the text for the reader's AI before they copy it, so they know exactly what they paste. */
export function AiPromptDialog() {
  const t = useTranslations("AiPage");
  const locale = useLocale();
  const [text, setText] = useState("");
  const [copy, setCopy] = useState<CopyState>("IDLE");

  function onOpenChange(open: boolean) {
    // Built on open: the origin is only known in the browser (localhost, a preview or production).
    if (open) setText(t("prompt", aiPromptValues(window.location.origin, locale)));
    setCopy("IDLE");
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("COPIED");
    } catch {
      setCopy("FAILED");
    }
  }

  let status = "";
  if (copy === "COPIED") status = t("copied");
  if (copy === "FAILED") status = t("copyFailed");

  return (
    <Dialog onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button />}>{t("showPrompt")}</DialogTrigger>
      <DialogContent closeLabel={t("close")} className="sm:max-w-2xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>
        {/* Focusable so the keyboard can scroll it; a named region, since a bare <pre> can't take a name. */}
        <pre
          role="region"
          tabIndex={0}
          aria-label={t("promptLabel")}
          className="max-h-[50vh] overflow-y-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {text}
        </pre>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button onClick={copyText}>
            <CopyIcon aria-hidden />
            {t("copy")}
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {status}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
