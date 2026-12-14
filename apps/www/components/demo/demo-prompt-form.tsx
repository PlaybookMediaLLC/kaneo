"use client";

import { Send, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { QUICK_PROMPTS } from "./demo-prompt-matcher";

export function DemoPromptForm({
  onSubmitPrompt,
  hasCustomTurns,
  onClearCustom,
}: {
  onSubmitPrompt: (prompt: string) => void;
  hasCustomTurns: boolean;
  onClearCustom: () => void;
}) {
  const [draft, setDraft] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSubmitPrompt(cleaned);
    setDraft("");
  };

  return (
    <div className="border-t border-border bg-stone-50 p-4 dark:bg-ink-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow-mono">TRY YOUR OWN SUPPORT QUESTION</p>
        {hasCustomTurns ? (
          <button
            type="button"
            onClick={onClearCustom}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-3" aria-hidden="true" />
            Reset custom turns
          </button>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="mt-2.5 flex gap-2">
        <label htmlFor="demo-prompt-input" className="sr-only">
          Ask the interactive sandbox AI agent a support question
        </label>
        <input
          id="demo-prompt-input"
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask about SSO, refunds, webhooks, Voice AI, or request a human..."
          className="min-h-10 min-w-0 flex-1 border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 border border-foreground bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Send className="size-3.5" aria-hidden="true" />
          Send
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onSubmitPrompt(example)}
            className="cursor-pointer border border-border bg-background px-2.5 py-1 text-left font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
