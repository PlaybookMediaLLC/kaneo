"use client";

import { ArrowRight, Check, Plug, ShieldCheck, Terminal } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { Button } from "@/components/ui/button";
import type { FlywheelStage, ProcedureUseCase } from "@/lib/flywheel";
import { cn } from "@/lib/utils";

function handleTabKeyDown(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  count: number,
  onSelectIndex: (nextIndex: number) => void,
) {
  let nextIndex: number | null = null;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    nextIndex = (index + 1) % count;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    nextIndex = (index - 1 + count) % count;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = count - 1;
  }
  if (nextIndex === null) return;
  event.preventDefault();
  onSelectIndex(nextIndex);
}

export function FlywheelStageExplorer({ stages }: { stages: FlywheelStage[] }) {
  const [activeId, setActiveId] = useState<FlywheelStage["id"]>(
    stages[0]?.id ?? "train",
  );
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = stages.find((s) => s.id === activeId) ?? stages[0];

  if (!current) return null;

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="AI Flywheel stages"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {stages.map((stage, index) => {
          const isActive = stage.id === current.id;
          return (
            <button
              key={stage.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`flywheel-panel-${stage.id}`}
              id={`flywheel-tab-${stage.id}`}
              onClick={() => setActiveId(stage.id)}
              onKeyDown={(event) =>
                handleTabKeyDown(event, index, stages.length, (nextIndex) => {
                  const nextStage = stages[nextIndex];
                  if (!nextStage) return;
                  setActiveId(nextStage.id);
                  buttonRefs.current[nextIndex]?.focus();
                })
              }
              className={cn(
                "group flex flex-col items-start border p-4 text-left transition-colors motion-reduce:transition-none",
                isActive
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-stone-50 text-foreground hover:border-foreground/40 dark:bg-ink-900",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[11px] tracking-wider",
                  isActive ? "text-background/70" : "text-muted-foreground",
                )}
              >
                {stage.step}
              </span>
              <span className="mt-1.5 flex w-full items-center justify-between text-base font-medium">
                {stage.label}
                <ArrowRight
                  className={cn(
                    "size-3.5 transition-transform motion-reduce:transition-none",
                    isActive
                      ? "translate-x-0.5 text-background"
                      : "text-muted-foreground group-hover:translate-x-0.5",
                  )}
                  aria-hidden="true"
                />
              </span>
            </button>
          );
        })}
      </div>

      <FrameMarked tone="signal" className="p-6 md:p-8">
        <div
          id={`flywheel-panel-${current.id}`}
          role="tabpanel"
          aria-labelledby={`flywheel-tab-${current.id}`}
          className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start"
        >
          <div className="min-w-0">
            <p className="eyebrow-mono inline-flex items-center gap-2 text-foreground">
              <span
                aria-hidden="true"
                className="inline-block size-1.5 bg-signal"
              />
              STAGE {current.step} · {current.label.toUpperCase()}
            </p>
            <h3 className="mt-3 text-display-sm text-foreground">
              {current.headline}
            </h3>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              {current.summary}
            </p>
            <p className="mt-4 border-l-2 border-border pl-3.5 text-[13px] leading-relaxed text-muted-foreground">
              {current.surfaceNote}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Button
                size="default"
                className="rounded-none px-5"
                render={<a href={current.href} />}
              >
                {current.ctaLabel}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              {current.relatedLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="link-quiet text-sm font-medium text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>

          <div className="min-w-0 border border-border bg-background p-5">
            <p className="eyebrow-mono text-foreground">SHIPPED GUARANTEES</p>
            <ul className="mt-4 space-y-3">
              {current.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground"
                >
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </FrameMarked>
    </div>
  );
}

export function ProcedureUseCaseTabs({
  useCases,
}: {
  useCases: ProcedureUseCase[];
}) {
  const [activeId, setActiveId] = useState<ProcedureUseCase["id"]>(
    useCases[0]?.id ?? "saas-billing",
  );
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = useCases.find((u) => u.id === activeId) ?? useCases[0];

  if (!current) return null;

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Procedure industry use cases"
        className="flex flex-wrap gap-2"
      >
        {useCases.map((item, index) => {
          const isActive = item.id === current.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`procedure-panel-${item.id}`}
              id={`procedure-tab-${item.id}`}
              onClick={() => setActiveId(item.id)}
              onKeyDown={(event) =>
                handleTabKeyDown(event, index, useCases.length, (nextIndex) => {
                  const nextItem = useCases[nextIndex];
                  if (!nextItem) return;
                  setActiveId(nextItem.id);
                  buttonRefs.current[nextIndex]?.focus();
                })
              }
              className={cn(
                "border px-4 py-2 font-mono text-xs uppercase tracking-wider transition-colors motion-reduce:transition-none",
                isActive
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-stone-50 text-foreground hover:border-foreground/40 dark:bg-ink-900",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <FrameMarked tone="surface" className="p-6 md:p-8">
        <div
          id={`procedure-panel-${current.id}`}
          role="tabpanel"
          aria-labelledby={`procedure-tab-${current.id}`}
          className="grid gap-8 lg:grid-cols-2"
        >
          <div className="min-w-0 space-y-5">
            <div>
              <p className="eyebrow-mono text-foreground">
                {current.label.toUpperCase()} PROCEDURE
              </p>
              <h3 className="mt-2 text-display-sm text-foreground">
                {current.title}
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                {current.summary}
              </p>
            </div>

            <div className="border border-border bg-background p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                whenToUse
              </p>
              <p className="mt-1.5 text-sm text-foreground">
                {current.whenToUse}
              </p>
            </div>

            <div className="border border-border bg-background p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                instructions (first 2,000 chars injected)
              </p>
              <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-foreground">
                {current.instructions}
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {current.allowedTools.map((tool) => (
                <span
                  key={tool}
                  className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground"
                >
                  <Plug
                    className="size-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {tool}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 bg-signal px-2.5 py-1 font-mono text-[11px] text-ink-950">
                <ShieldCheck className="size-3" aria-hidden="true" />
                policy: {current.toolPolicy}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col justify-between border border-border bg-background">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <span className="eyebrow-mono inline-flex shrink-0 items-center gap-1.5 text-foreground">
                  <Terminal className="size-3.5" aria-hidden="true" />
                  EXECUTION TRACE
                </span>
                <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
                  {current.mcpExample}
                </span>
              </div>
              <div className="divide-y divide-border">
                {current.trace.map((step) => (
                  <div key={`${step.actor}-${step.line}`} className="p-4">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {step.actor}
                    </span>
                    <p className="mt-1 break-words text-sm leading-relaxed text-foreground">
                      {step.line}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-border bg-stone-50 px-4 py-3 font-mono text-[11px] text-muted-foreground dark:bg-ink-900">
              Write tools outside `allowedTools` are automatically disabled
              while this skill is active.
            </div>
          </div>
        </div>
      </FrameMarked>
    </div>
  );
}
