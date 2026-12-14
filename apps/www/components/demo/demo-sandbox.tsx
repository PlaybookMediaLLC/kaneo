"use client";

import { brand } from "@kaneo/branding";
import {
  Bot,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { cn } from "@/lib/utils";
import { DemoPromptForm } from "./demo-prompt-form";
import { matchDemoPrompt, type PromptMatchResult } from "./demo-prompt-matcher";
import {
  CHANNELS,
  type ChannelId,
  type MessageTurn,
  USE_CASES,
  type UseCaseId,
} from "./demo-sandbox-data";

function DemoTurnCard({ turn }: { turn: MessageTurn }) {
  if (turn.role === "system") {
    return (
      <div className="flex items-start gap-2.5 border border-dashed border-border bg-background px-4 py-3 text-xs">
        <Sparkles
          className="mt-0.5 size-3.5 shrink-0 text-foreground"
          aria-hidden="true"
        />
        <div>
          <span className="font-mono font-medium uppercase text-foreground">
            {turn.author}:{" "}
          </span>
          <span className="text-muted-foreground">{turn.body}</span>
        </div>
      </div>
    );
  }

  const isCustomer = turn.role === "customer";
  const isAi = turn.role === "ai";

  return (
    <div
      className={cn(
        "border p-4",
        isCustomer
          ? "border-border bg-background"
          : isAi
            ? "border-foreground/25 bg-background"
            : "border-border bg-stone-50 dark:bg-ink-850",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
          {isAi ? (
            <Bot className="size-3.5" aria-hidden="true" />
          ) : (
            <User className="size-3.5" aria-hidden="true" />
          )}
          {turn.author}
        </span>
        {turn.tag ? (
          <span
            className={cn(
              "px-2 py-0.5 font-mono text-[10px] font-medium",
              isAi
                ? "bg-signal text-ink-950"
                : "border border-border text-muted-foreground",
            )}
          >
            {turn.tag}
          </span>
        ) : null}
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
        {turn.body}
      </p>
      {turn.citation ? (
        <p className="mt-3 inline-flex items-center gap-1.5 border border-border bg-stone-50 px-2.5 py-1 font-mono text-[11px] text-muted-foreground dark:bg-ink-900">
          <CheckCircle2 className="size-3 text-foreground" aria-hidden="true" />
          Cited source: {turn.citation}
        </p>
      ) : null}
    </div>
  );
}

function DemoInspectorPanel({
  title,
  summary,
  ingestionNote,
  guardrail,
  citedSource,
  linkedArtifact,
  deliveryStatus,
  activeBadge,
}: {
  title: string;
  summary: string;
  ingestionNote: string;
  guardrail: string;
  citedSource: string;
  linkedArtifact: string;
  deliveryStatus: string;
  activeBadge?: string;
}) {
  return (
    <FrameMarked tone="signal" className="flex flex-col justify-between p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow-mono inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block size-1.5 bg-signal"
            />
            UNDER THE HOOD
          </p>
          {activeBadge ? (
            <span className="bg-signal px-2 py-0.5 font-mono text-[10px] font-medium text-ink-950">
              {activeBadge}
            </span>
          ) : null}
        </div>
        <h3 className="mt-3 text-xl font-normal text-foreground">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {summary}
        </p>

        <dl className="mt-6 space-y-4 border-t border-border pt-5 text-sm">
          <div>
            <dt className="eyebrow-mono">CHANNEL MECHANISM</dt>
            <dd className="mt-1 text-foreground">{ingestionNote}</dd>
          </div>
          <div>
            <dt className="eyebrow-mono">GUARDRAIL ENFORCED</dt>
            <dd className="mt-1 inline-flex items-start gap-2 text-foreground">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-foreground"
                aria-hidden="true"
              />
              <span>{guardrail}</span>
            </dd>
          </div>
          <div>
            <dt className="eyebrow-mono">GROUNDING SOURCE</dt>
            <dd className="mt-1 font-mono text-xs text-muted-foreground">
              {citedSource}
            </dd>
          </div>
          <div>
            <dt className="eyebrow-mono">PRODUCT LOOP ARTIFACT</dt>
            <dd className="mt-1 font-mono text-xs text-muted-foreground">
              {linkedArtifact}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 border-t border-border pt-4 font-mono text-xs text-muted-foreground">
        Status: <span className="text-foreground">{deliveryStatus}</span>
      </div>
    </FrameMarked>
  );
}

function DemoPresetSelectors({
  channelId,
  useCaseId,
  onSelectChannel,
  onSelectUseCase,
}: {
  channelId: ChannelId;
  useCaseId: UseCaseId;
  onSelectChannel: (id: ChannelId) => void;
  onSelectUseCase: (id: UseCaseId) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="border border-border bg-stone-50 p-4 dark:bg-ink-900">
        <p className="eyebrow-mono">1. PICK A CHANNEL</p>
        <div
          role="group"
          aria-label="Demo channel"
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {CHANNELS.map((item) => {
            const Icon = item.icon;
            const active = item.id === channelId;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectChannel(item.id)}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center justify-center gap-2 border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border border-border bg-stone-50 p-4 dark:bg-ink-900">
        <p className="eyebrow-mono">2. PICK A USE CASE</p>
        <div
          role="group"
          aria-label="Demo use case"
          className="mt-3 grid grid-cols-2 gap-2"
        >
          {USE_CASES.map((item) => {
            const active = item.id === useCaseId;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectUseCase(item.id)}
                className={cn(
                  "min-h-10 cursor-pointer border px-3 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type KeyedTurn = {
  id: string;
  turn: MessageTurn;
};

export function DemoSandbox() {
  const [channelId, setChannelId] = useState<ChannelId>("widget");
  const [useCaseId, setUseCaseId] = useState<UseCaseId>("saas");
  const [visibleSteps, setVisibleSteps] = useState(USE_CASES[0].turns.length);
  const [customTurns, setCustomTurns] = useState<KeyedTurn[]>([]);
  const [lastMatch, setLastMatch] = useState<PromptMatchResult | null>(null);
  const timersRef = useRef<number[]>([]);
  const nextTurnIdRef = useRef(0);

  const clearTimers = useCallback(() => {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const channel = CHANNELS.find((c) => c.id === channelId) ?? CHANNELS[0];
  const scenario = USE_CASES.find((u) => u.id === useCaseId) ?? USE_CASES[0];
  const meta = scenario.channelOverride[channelId];
  const ChannelIcon = channel.icon;

  const selectChannel = (id: ChannelId) => {
    clearTimers();
    setChannelId(id);
    setVisibleSteps(scenario.turns.length);
    setCustomTurns([]);
    setLastMatch(null);
  };

  const selectUseCase = (id: UseCaseId) => {
    clearTimers();
    const nextScenario = USE_CASES.find((u) => u.id === id) ?? USE_CASES[0];
    setUseCaseId(id);
    setVisibleSteps(nextScenario.turns.length);
    setCustomTurns([]);
    setLastMatch(null);
  };

  const replay = () => {
    clearTimers();
    setCustomTurns([]);
    setLastMatch(null);
    const totalTurns = scenario.turns.length;
    if (
      totalTurns <= 1 ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      setVisibleSteps(totalTurns);
      return;
    }
    setVisibleSteps(1);
    for (let step = 2; step <= totalTurns; step++) {
      const delay = 450 + (step - 2) * 500;
      const timerId = window.setTimeout(() => setVisibleSteps(step), delay);
      timersRef.current.push(timerId);
    }
  };

  const handleSubmitPrompt = (prompt: string) => {
    clearTimers();
    setVisibleSteps(scenario.turns.length);
    const match = matchDemoPrompt(prompt, {
      channel: channelId,
      useCase: useCaseId,
      brandName: brand.name,
    });
    setLastMatch(match);
    const batchId = nextTurnIdRef.current++;
    const nextBatch = match.turns.map((turn, offset) => ({
      id: `custom-${batchId}-${offset}-${turn.role}`,
      turn,
    }));
    setCustomTurns((prev) => [...prev, ...nextBatch]);
  };

  const renderedTurns: KeyedTurn[] = [
    ...scenario.turns.slice(0, visibleSteps).map((turn) => ({
      id: `${useCaseId}-${turn.role}-${turn.author}-${turn.body.slice(0, 24)}`,
      turn,
    })),
    ...customTurns,
  ];

  return (
    <div className="space-y-6">
      <DemoPresetSelectors
        channelId={channelId}
        useCaseId={useCaseId}
        onSelectChannel={selectChannel}
        onSelectUseCase={selectUseCase}
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <FrameMarked tone="surface" className="flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center border border-border bg-stone-50 dark:bg-ink-900">
                <ChannelIcon
                  className="size-4 text-foreground"
                  aria-hidden="true"
                />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {meta.subject}
                </p>
                <p className="text-xs text-muted-foreground">
                  {meta.customerHandle} · {channel.headerTitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="border border-border bg-stone-50 px-2 py-0.5 font-mono text-[11px] text-foreground dark:bg-ink-900">
                {channel.badge}
              </span>
              <button
                type="button"
                onClick={replay}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 border border-border bg-background px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Replay
              </button>
            </div>
          </div>

          <div aria-live="polite" className="flex-1 space-y-4 p-5 md:p-6">
            {renderedTurns.map(({ id, turn }) => (
              <DemoTurnCard key={id} turn={turn} />
            ))}
          </div>

          <DemoPromptForm
            onSubmitPrompt={handleSubmitPrompt}
            hasCustomTurns={customTurns.length > 0}
            onClearCustom={() => {
              setCustomTurns([]);
              setLastMatch(null);
            }}
          />
        </FrameMarked>

        <DemoInspectorPanel
          title={`${scenario.label} via ${channel.label}`}
          summary={scenario.summary}
          ingestionNote={channel.ingestionNote}
          guardrail={lastMatch?.guardrail ?? scenario.guardrail}
          citedSource={lastMatch?.citedSource ?? scenario.citedSource}
          linkedArtifact={lastMatch?.linkedArtifact ?? scenario.linkedArtifact}
          deliveryStatus={lastMatch?.deliveryStatus ?? meta.deliveryStatus}
          activeBadge={lastMatch?.badge}
        />
      </div>
    </div>
  );
}
