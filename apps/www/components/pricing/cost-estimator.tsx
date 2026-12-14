"use client";

import { brand } from "@kaneo/branding";
import NumberFlow from "@number-flow/react";
import { ArrowRight, Check, KeyRound, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { estimateOptimalPlan } from "@/components/roi-calculator/calc";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { links } from "@/lib/home";
import { type Interval, usd } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type EstimatorMode = "all-in-one" | "compare";

// Public baseline for per-outcome AI + per-seat helpdesk comparison ($0.99/outcome + $39/seat).
const LEGACY_PER_OUTCOME = 0.99;
const LEGACY_PER_SEAT = 39;

export function CostEstimator() {
  const [mode, setMode] = useState<EstimatorMode>("all-in-one");
  const [interval, setInterval] = useState<Interval>("annual");
  const [conversations, setConversations] = useState(5000);
  const [resolutionRate, setResolutionRate] = useState(50);
  const [teammates, setTeammates] = useState(8);
  const [byok, setByok] = useState(false);

  const estimate = useMemo(() => {
    const aiResolutions = Math.round(conversations * (resolutionRate / 100));
    const bestPlan = estimateOptimalPlan(
      aiResolutions,
      teammates,
      interval,
      byok,
    );
    const legacyAiMonthly = Math.round(aiResolutions * LEGACY_PER_OUTCOME);
    const legacySeatsMonthly = teammates * LEGACY_PER_SEAT;
    const legacyTotalMonthly = legacyAiMonthly + legacySeatsMonthly;
    const monthlySavings = Math.max(
      0,
      legacyTotalMonthly - bestPlan.totalMonthly,
    );
    const annualSavings = monthlySavings * 12;
    const effectivePerResolution =
      aiResolutions > 0 ? bestPlan.totalMonthly / aiResolutions : 0;

    return {
      aiResolutions,
      bestPlan,
      legacyAiMonthly,
      legacySeatsMonthly,
      legacyTotalMonthly,
      monthlySavings,
      annualSavings,
      effectivePerResolution,
    };
  }, [conversations, resolutionRate, teammates, interval, byok]);

  const checkoutHref = `${links.signUp}?checkout=${estimate.bestPlan.tierId}-${interval}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Estimator view"
          className="inline-flex flex-wrap border border-border bg-stone-50 p-1 text-sm dark:bg-ink-900"
        >
          {(
            [
              { id: "all-in-one", label: "All-in-one plan" },
              {
                id: "compare",
                label: "Compare vs $0.99/outcome + per-seat helpdesk",
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={cn(
                "min-h-9 cursor-pointer px-4 py-1.5 text-left text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mode === tab.id
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Estimator billing interval"
          className="inline-flex border border-border bg-stone-50 p-1 text-xs dark:bg-ink-900"
        >
          {(["monthly", "annual"] as const).map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={interval === period}
              onClick={() => setInterval(period)}
              className={cn(
                "min-h-8 cursor-pointer px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                interval === period
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {period === "monthly" ? "Monthly" : "Yearly (20% off)"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <FrameMarked tone="surface" className="p-6 md:p-8">
          <p className="eyebrow-mono">WORKLOAD INPUTS</p>
          <div className="mt-6 space-y-7">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="estimator-conversations"
                  className="text-sm font-medium text-foreground"
                >
                  Monthly support conversations
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {conversations.toLocaleString("en-US")} / mo
                </span>
              </div>
              <input
                id="estimator-conversations"
                type="range"
                min={500}
                max={40000}
                step={500}
                value={conversations}
                onChange={(e) => setConversations(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>500</span>
                <span>10,000</span>
                <span>25,000</span>
                <span>40,000</span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="estimator-resolution"
                  className="text-sm font-medium text-foreground"
                >
                  AI resolution rate
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {resolutionRate}% (
                  {estimate.aiResolutions.toLocaleString("en-US")} AI
                  replies/mo)
                </span>
              </div>
              <input
                id="estimator-resolution"
                type="range"
                min={20}
                max={85}
                step={5}
                value={resolutionRate}
                onChange={(e) => setResolutionRate(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>20%</span>
                <span>Illustrative 50%</span>
                <span>85%</span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Assumes 1 AI reply per resolved conversation.
              </p>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="estimator-teammates"
                  className="text-sm font-medium text-foreground"
                >
                  Support &amp; product teammates
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {teammates} {teammates === 1 ? "seat" : "seats"}
                </span>
              </div>
              <input
                id="estimator-teammates"
                type="range"
                min={1}
                max={50}
                step={1}
                value={teammates}
                onChange={(e) => setTeammates(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>1</span>
                <span>10</span>
                <span>25</span>
                <span>50</span>
              </div>
            </div>

            <div className="border-t border-border pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <KeyRound
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Bring your own model key (BYOK)</span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Connect OpenAI, Anthropic, or OpenRouter for $0 unlimited,
                    uncounted AI replies on any plan.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={byok}
                  aria-label="Enable bring your own model key"
                  onClick={() => setByok((prev) => !prev)}
                  className={cn(
                    "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    byok
                      ? "border-foreground bg-signal"
                      : "border-border bg-background",
                  )}
                >
                  <span
                    className={cn(
                      "block size-4 transition-transform motion-reduce:transition-none",
                      byok
                        ? "translate-x-5.5 bg-ink-950"
                        : "translate-x-1 bg-muted-foreground",
                    )}
                  />
                </button>
              </div>
            </div>
          </div>
        </FrameMarked>

        <FrameMarked
          tone="signal"
          className="flex flex-col justify-between p-6 md:p-8"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow-mono inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block size-1.5 bg-signal"
                />
                RECOMMENDED: {estimate.bestPlan.tierName.toUpperCase()}
              </span>
              {byok && (
                <span className="bg-signal px-2 py-0.5 font-mono text-[11px] font-medium text-ink-950">
                  BYOK UNLIMITED AI
                </span>
              )}
            </div>

            <div className="mt-6 grid gap-6 border-b border-border pb-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Estimated {brand.name} cost
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <NumberFlow
                    value={estimate.bestPlan.totalMonthly}
                    locales="en-US"
                    format={{
                      style: "currency",
                      currency: "USD",
                      maximumFractionDigits: 0,
                    }}
                    respectMotionPreference
                    className="text-4xl tracking-[-0.03em] tabular-nums text-foreground"
                  />
                  <span className="text-sm text-muted-foreground">/ mo</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {usd(estimate.bestPlan.totalMonthly * 12)} / year
                  {estimate.effectivePerResolution > 0 &&
                    ` · $${estimate.effectivePerResolution.toFixed(3)} per AI reply`}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Estimated annual savings
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <NumberFlow
                    value={estimate.annualSavings}
                    locales="en-US"
                    format={{
                      style: "currency",
                      currency: "USD",
                      maximumFractionDigits: 0,
                    }}
                    respectMotionPreference
                    className="text-4xl tracking-[-0.03em] tabular-nums text-foreground"
                  />
                  <span className="text-sm text-muted-foreground">/ yr</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  vs {usd(estimate.legacyTotalMonthly)}/mo ($0.99/outcome + $
                  {LEGACY_PER_SEAT}/seat)
                </p>
              </div>
            </div>

            {mode === "all-in-one" ? (
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">
                    {estimate.bestPlan.tierName} base ({interval})
                  </dt>
                  <dd className="font-mono tabular-nums text-foreground">
                    {usd(estimate.bestPlan.baseMonthly)} / mo
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">
                    {teammates} teammates{" "}
                    {estimate.bestPlan.tierId === "starter"
                      ? "(2 included, $4/extra)"
                      : "(unlimited included)"}
                  </dt>
                  <dd className="font-mono tabular-nums text-foreground">
                    {estimate.bestPlan.extraSeatCost === 0
                      ? "$0"
                      : `${usd(estimate.bestPlan.extraSeatCost)} / mo`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">
                    {byok
                      ? "AI replies via your own key"
                      : `AI replies (${estimate.bestPlan.includedReplies.toLocaleString("en-US")} included)`}
                  </dt>
                  <dd className="font-mono tabular-nums text-foreground">
                    {byok
                      ? "$0 unlimited"
                      : estimate.bestPlan.extraAiCost === 0
                        ? "Included"
                        : `+${usd(estimate.bestPlan.extraAiCost)} / mo`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                  <dt className="font-medium text-foreground">
                    Included modules
                  </dt>
                  <dd className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Check
                      className="size-3.5 text-foreground"
                      aria-hidden="true"
                    />
                    Inbox, AI, Help Center, Feedback, Roadmap, Projects
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="mt-6 space-y-3 text-sm">
                <div className="border border-border bg-background p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-medium text-foreground">
                      Per-outcome AI + per-seat helpdesk
                    </span>
                    <span className="font-mono font-medium tabular-nums text-foreground">
                      {usd(estimate.legacyTotalMonthly)} / mo
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    {estimate.aiResolutions.toLocaleString("en-US")} resolutions
                    × $0.99 ({usd(estimate.legacyAiMonthly)}) + {teammates}{" "}
                    seats × ${LEGACY_PER_SEAT} (
                    {usd(estimate.legacySeatsMonthly)})
                  </p>
                </div>
                <div className="border border-foreground/30 bg-background p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      {brand.name} {estimate.bestPlan.tierName}
                    </span>
                    <span className="bg-signal px-2 py-0.5 font-mono font-medium tabular-nums text-ink-950">
                      {usd(estimate.bestPlan.totalMonthly)} / mo
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    Save {usd(estimate.monthlySavings)} every month (
                    {usd(estimate.annualSavings)} / year) with inbox, AI, help
                    center, feedback, roadmap, and projects together.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button
              size="lg"
              className={cn(
                "rounded-none px-5",
                track("Start trial", "pricing-estimator"),
              )}
              render={<a href={checkoutHref} />}
            >
              Start {estimate.bestPlan.tierName} trial
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="rounded-none px-5"
              render={<a href="/roi-calculator" />}
            >
              Open 3-year ROI calculator
            </Button>
          </div>
        </FrameMarked>
      </div>
    </div>
  );
}
