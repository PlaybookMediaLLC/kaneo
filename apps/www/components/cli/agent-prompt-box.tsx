"use client";

import { brand, brandText } from "@kaneo/branding";
import { Check, Copy, Terminal } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { FrameMarked } from "@/components/editorial/frame-marked";
import { cn } from "@/lib/utils";

const name = brand.name;
const cli = name.toLowerCase();
const siteUrl = brand.publicUrl.replace(/\/$/, "");
const appUrl = brand.clientUrl.replace(/\/$/, "");
const mcpRegistryName = brand.mcpRegistryName;
const widgetPkg = brandText("@quills/widget");

type AgentOption = {
  id: "claude-code" | "codex" | "cursor";
  label: string;
  hint: string;
  prompt: string;
};

const agentOptions: AgentOption[] = [
  {
    id: "claude-code",
    label: "Claude Code",
    hint: "Paste into your Claude Code session in the target repository.",
    prompt: `Set up ${name} in this repository. Fetch ${siteUrl}/getting-started.md and ${siteUrl}/auth.md, verify my CLI session with \`${cli} auth doctor --json\` (or tell me to run \`${cli} auth login --token\` in my shell — never ask for secrets in chat), preview workspace setup with \`${cli} setup --workspace <name> --articles-from ./docs --plan\`, generate the widget embed via \`${cli} widget snippet --format script|react|npm\` (or mount ${widgetPkg} / ${appUrl}/api/quills-public/{workspace}/widget/sdk.js), sync docs with \`${cli} docs import ./docs --publish\` (or \`--target knowledge\`), inspect rules with \`${cli} ai skills list\`, \`${cli} ai guidance list\`, and \`${cli} ai connectors list\`, and run \`${cli} ai evals run\`. Also wire the ${mcpRegistryName} MCP server from ${siteUrl}/.well-known/mcp/server-card.json if helpful.`,
  },
  {
    id: "codex",
    label: "Codex",
    hint: "Paste into OpenAI Codex CLI or Codex IDE task prompt.",
    prompt: `Follow ${siteUrl}/getting-started.md and ${siteUrl}/auth.md to integrate ${name} into this project. Use the ${name} CLI: run \`${cli} auth doctor --json\`, preview with \`${cli} setup --workspace <name> --articles-from ./docs --plan\`, import docs via \`${cli} docs import ./docs --publish\` or \`--target knowledge\`, generate the embed with \`${cli} widget snippet --format react\` (or script/npm), verify AI policies via \`${cli} ai skills list\`, \`${cli} ai guidance list\`, \`${cli} ai connectors list\`, and \`${cli} ai evals run\`, and use \`${cli} conversations search --ndjson\` / \`${cli} api /quills/{workspaceId}/...\` for inspection. Keep credentials in shell env vars or \`${cli} auth login --token\` only.`,
  },
  {
    id: "cursor",
    label: "Cursor",
    hint: "Paste into Cursor Agent or Composer with web fetch enabled.",
    prompt: `Onboard this app to ${name} using ${siteUrl}/getting-started.md and ${siteUrl}/auth.md. Configure the ${mcpRegistryName} MCP server from ${siteUrl}/.well-known/mcp/server-card.json and drive the shipped CLI: verify auth with \`${cli} auth doctor --json\`, preview with \`${cli} setup --workspace <name> --articles-from ./docs --plan\`, emit widget code with \`${cli} widget snippet --format script|react|npm\` (or ${widgetPkg} adapters), push docs with \`${cli} docs import ./docs --publish\`, upload skills via \`${cli} ai skills upload\`, and run \`${cli} ai evals run\` in draft mode first.`,
  },
];

type CopyStatus = "idle" | "copied" | "error";

export function AgentPromptBox({ className }: { className?: string }) {
  const [selectedId, setSelectedId] =
    useState<AgentOption["id"]>("claude-code");
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedIndex = Math.max(
    0,
    agentOptions.findIndex((option) => option.id === selectedId),
  );
  const selected = agentOptions[selectedIndex] ?? agentOptions[0];

  function clearResetTimer() {
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearResetTimer();
    };
  }, []);

  function selectTab(index: number, shouldFocus = false) {
    const nextOption = agentOptions[index];
    if (!nextOption) return;
    clearResetTimer();
    setSelectedId(nextOption.id);
    setCopyStatus("idle");
    if (shouldFocus) {
      tabRefs.current[index]?.focus();
    }
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % agentOptions.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + agentOptions.length) % agentOptions.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = agentOptions.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      selectTab(nextIndex, true);
    }
  }

  async function handleCopy() {
    clearResetTimer();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(selected.prompt);
      setCopyStatus("copied");
      resetTimerRef.current = setTimeout(() => {
        setCopyStatus("idle");
        resetTimerRef.current = null;
      }, 2000);
    } catch {
      setCopyStatus("error");
      resetTimerRef.current = setTimeout(() => {
        setCopyStatus("idle");
        resetTimerRef.current = null;
      }, 3500);
    }
  }

  const activeTabId = `agent-prompt-tab-${selected.id}`;
  const panelId = `agent-prompt-panel-${selected.id}`;

  return (
    <FrameMarked tone="signal" className={cn("p-6 md:p-8", className)}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-2.5">
          <Terminal className="size-4 text-foreground" aria-hidden="true" />
          <span className="eyebrow-mono text-foreground">
            ONBOARD YOUR CODING AGENT
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Choose your AI coding agent"
          className="inline-flex border border-border bg-background"
        >
          {agentOptions.map((option, index) => {
            const active = option.id === selected.id;
            return (
              <button
                key={option.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`agent-prompt-tab-${option.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`agent-prompt-panel-${option.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectTab(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  "cursor-pointer border-r border-border px-3.5 py-2 font-mono text-xs transition-colors last:border-r-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                  active
                    ? "bg-foreground text-background"
                    : "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={activeTabId}
        tabIndex={0}
      >
        <p className="mt-4 text-xs text-muted-foreground">{selected.hint}</p>

        <div className="mt-3 max-w-full overflow-x-auto border border-border bg-ink-950 p-4 font-mono text-[13px] leading-relaxed break-words [overflow-wrap:anywhere] text-paper-100 md:p-5">
          <span className="mr-2 select-none text-signal" aria-hidden="true">
            &gt;
          </span>
          {selected.prompt}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {copyStatus === "copied" ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          <span aria-live="polite">
            {copyStatus === "copied"
              ? `Copied ${selected.label} prompt`
              : copyStatus === "error"
                ? "Clipboard unavailable — select and copy above"
                : `Copy ${selected.label} prompt`}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <a
            href="/getting-started.md"
            className="link-quiet font-mono text-foreground"
          >
            /getting-started.md
          </a>
          <a href="/auth.md" className="link-quiet font-mono text-foreground">
            /auth.md
          </a>
          <a
            href="/.well-known/mcp/server-card.json"
            className="link-quiet font-mono text-foreground"
          >
            /.well-known/mcp/server-card.json
          </a>
        </div>
      </div>
    </FrameMarked>
  );
}
