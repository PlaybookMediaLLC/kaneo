"use client";

import { brand } from "@kaneo/branding";
import NumberFlow from "@number-flow/react";
import { ArrowRight, Check, KeyRound, Link2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { links } from "@/lib/home";
import { usd } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import {
  calculateRoi,
  DEFAULT_ROI_INPUTS,
  decodeRoiParams,
  encodeRoiParams,
  type RoiInputs,
  STACK_PRESETS,
  type StackId,
} from "./calc";

const STACK_LIST = Object.values(STACK_PRESETS);
const ILLUSTRATIVE_RESOLUTION_RATE = 50;
const MIN_RESOLUTION_RATE = 20;
const MAX_RESOLUTION_RATE = 85;
const ILLUSTRATIVE_MARKER_PERCENT =
  ((ILLUSTRATIVE_RESOLUTION_RATE - MIN_RESOLUTION_RATE) /
    (MAX_RESOLUTION_RATE - MIN_RESOLUTION_RATE)) *
  100;

export function RoiCalculator() {
  const [inputs, setInputs] = useState<RoiInputs>(DEFAULT_ROI_INPUTS);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "updated">(
    "idle",
  );
  const shareResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.location.search) return;
    setInputs(decodeRoiParams(window.location.search));
  }, []);

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
    };
  }, []);

  const result = useMemo(() => calculateRoi(inputs), [inputs]);
  const activeStack = STACK_PRESETS[inputs.stack];

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const query = encodeRoiParams(inputs);
    const shareUrl = `${window.location.origin}${window.location.pathname}?${query}`;
    window.history.replaceState(null, "", `?${query}`);
    if (shareResetTimerRef.current !== null) {
      window.clearTimeout(shareResetTimerRef.current);
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus("copied");
    } catch {
      // Clipboard may be unavailable in restricted contexts; URL is still updated in the bar.
      setShareStatus("updated");
    }
    shareResetTimerRef.current = window.setTimeout(() => {
      setShareStatus("idle");
      shareResetTimerRef.current = null;
    }, 2500);
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <FrameMarked tone="surface" className="p-6 md:p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="eyebrow-mono">YOUR SUPPORT PROFILE</p>
            <button
              type="button"
              onClick={() => setInputs(DEFAULT_ROI_INPUTS)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset defaults
            </button>
          </div>

          <div className="mt-7 space-y-7">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="roi-conversations"
                  className="text-sm font-medium text-foreground"
                >
                  Conversations per month
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {inputs.conversationsPerMonth.toLocaleString("en-US")}
                </span>
              </div>
              <input
                id="roi-conversations"
                type="range"
                min={500}
                max={50000}
                step={500}
                value={inputs.conversationsPerMonth}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    conversationsPerMonth: Number(e.target.value),
                  }))
                }
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>500</span>
                <span>15,000</span>
                <span>35,000</span>
                <span>50,000</span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="roi-teammates"
                  className="text-sm font-medium text-foreground"
                >
                  Support teammates
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {inputs.teammates}{" "}
                  {inputs.teammates === 1 ? "person" : "people"}
                </span>
              </div>
              <input
                id="roi-teammates"
                type="range"
                min={1}
                max={100}
                step={1}
                value={inputs.teammates}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    teammates: Number(e.target.value),
                  }))
                }
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>1</span>
                <span>25</span>
                <span>50</span>
                <span>100</span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="roi-employee-cost"
                  className="text-sm font-medium text-foreground"
                >
                  Fully loaded annual cost per agent
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {usd(inputs.annualCostPerEmployee)}
                </span>
              </div>
              <input
                id="roi-employee-cost"
                type="range"
                min={35000}
                max={140000}
                step={2500}
                value={inputs.annualCostPerEmployee}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    annualCostPerEmployee: Number(e.target.value),
                  }))
                }
                className="mt-3 h-2 w-full cursor-pointer accent-foreground"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>$35k</span>
                <span>$65k</span>
                <span>$100k</span>
                <span>$140k</span>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="roi-resolution"
                  className="text-sm font-medium text-foreground"
                >
                  Target AI resolution rate
                </label>
                <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                  {inputs.resolutionRate}% (
                  {result.aiResolvedPerMonth.toLocaleString("en-US")}/mo)
                </span>
              </div>
              <div className="relative mt-3 pt-5">
                <div
                  style={{ left: `${ILLUSTRATIVE_MARKER_PERCENT}%` }}
                  className="pointer-events-none absolute top-0 -translate-x-1/2"
                >
                  <span className="inline-block border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                    Illustrative {ILLUSTRATIVE_RESOLUTION_RATE}%
                  </span>
                </div>
                <input
                  id="roi-resolution"
                  type="range"
                  min={MIN_RESOLUTION_RATE}
                  max={MAX_RESOLUTION_RATE}
                  step={1}
                  value={inputs.resolutionRate}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      resolutionRate: Number(e.target.value),
                    }))
                  }
                  className="h-2 w-full cursor-pointer accent-foreground"
                />
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>20%</span>
                <span>Illustrative {ILLUSTRATIVE_RESOLUTION_RATE}%</span>
                <span>85%</span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Assumes 1 AI reply per resolved conversation.
              </p>
            </div>

            <fieldset className="border-t border-border pt-6">
              <legend className="text-sm font-medium text-foreground">
                Current helpdesk &amp; AI stack
              </legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {STACK_LIST.map((stack) => {
                  const selected = inputs.stack === stack.id;
                  return (
                    <button
                      key={stack.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setInputs((prev) => ({
                          ...prev,
                          stack: stack.id as StackId,
                        }))
                      }
                      className={cn(
                        "cursor-pointer border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        selected
                          ? "border-foreground bg-background"
                          : "border-border bg-background/50 hover:border-foreground/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-foreground">
                          {stack.name}
                        </span>
                        {selected && (
                          <span
                            className="size-2 bg-signal"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {stack.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex items-start justify-between gap-4 border-t border-border pt-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <KeyRound
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Bring your own model key (BYOK)</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Zero AI reply overages on any plan using your own OpenAI,
                  Anthropic, or OpenRouter key.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={inputs.byok}
                aria-label="Enable bring your own model key"
                onClick={() =>
                  setInputs((prev) => ({ ...prev, byok: !prev.byok }))
                }
                className={cn(
                  "relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  inputs.byok
                    ? "border-foreground bg-signal"
                    : "border-border bg-background",
                )}
              >
                <span
                  className={cn(
                    "block size-4 transition-transform motion-reduce:transition-none",
                    inputs.byok
                      ? "translate-x-5.5 bg-ink-950"
                      : "translate-x-1 bg-muted-foreground",
                  )}
                />
              </button>
            </div>
          </div>
        </FrameMarked>

        <FrameMarked
          tone="signal"
          className="flex flex-col justify-between p-6 md:p-8"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow-mono inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block size-1.5 bg-signal"
                />
                3-YEAR IMPACT MODEL
              </span>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-border bg-background px-3 font-mono text-[11px] font-medium text-foreground transition-colors hover:border-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {shareStatus !== "idle" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  <Link2 className="size-3.5" aria-hidden="true" />
                )}
                <span aria-live="polite">
                  {shareStatus === "copied"
                    ? "Link copied"
                    : shareStatus === "updated"
                      ? "URL updated"
                      : "Share calculation"}
                </span>
              </button>
            </div>

            <div className="mt-6 border-b border-border pb-6">
              <p className="text-xs font-medium text-muted-foreground">
                Estimated 3-year total value (software savings + reclaimed agent
                capacity)
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <NumberFlow
                  value={result.threeYearTotalSavings}
                  locales="en-US"
                  format={{
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 0,
                  }}
                  respectMotionPreference
                  className="text-display-lg tracking-[-0.03em] tabular-nums text-foreground md:text-display-xl"
                />
                <span className="bg-signal px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-ink-950">
                  {result.roiPercent.toLocaleString("en-US")}% 3-YR ROI
                </span>
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-b border-border pb-6 sm:grid-cols-3">
              <div className="border border-border bg-background p-4">
                <p className="eyebrow-mono">3-YR SOFTWARE SAVINGS</p>
                <p className="mt-2 text-2xl font-normal tabular-nums text-foreground">
                  {usd(result.threeYearSoftwareSavings)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  vs {activeStack.name}
                </p>
              </div>
              <div className="border border-border bg-background p-4">
                <p className="eyebrow-mono">AGENTS FREED</p>
                <p className="mt-2 text-2xl font-normal tabular-nums text-foreground">
                  {result.agentsFreed} FTE
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {result.hoursFreedPerYear.toLocaleString("en-US")} hrs / yr
                </p>
              </div>
              <div className="border border-border bg-background p-4">
                <p className="eyebrow-mono">RECOMMENDED PLAN</p>
                <p className="mt-2 text-2xl font-normal tabular-nums text-foreground">
                  {usd(result.platformMonthlyCost)}/mo
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {brand.name} {result.recommendedTierName} (annual)
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow-mono">YEAR 1–3 BREAKDOWN</p>
                <p className="text-xs text-muted-foreground">
                  Includes onboarding ramp &amp; Teach Loop gains
                </p>
              </div>
              <div className="mt-3 overflow-x-auto border border-border bg-background">
                <table className="w-full border-collapse text-left text-xs">
                  <caption className="sr-only">
                    Year 1 to Year 3 software cost and capacity value breakdown
                    comparing {activeStack.name} and {brand.name}
                  </caption>
                  <thead>
                    <tr className="border-b border-border bg-stone-50 dark:bg-ink-900">
                      <th
                        scope="col"
                        className="p-3 font-medium text-muted-foreground"
                      >
                        Year
                      </th>
                      <th
                        scope="col"
                        className="p-3 font-medium text-muted-foreground"
                      >
                        AI rate
                      </th>
                      <th
                        scope="col"
                        className="p-3 font-medium text-muted-foreground"
                      >
                        {activeStack.name}
                      </th>
                      <th
                        scope="col"
                        className="p-3 font-medium text-muted-foreground"
                      >
                        {brand.name}
                      </th>
                      <th
                        scope="col"
                        className="p-3 font-medium text-muted-foreground"
                      >
                        Capacity value
                      </th>
                      <th
                        scope="col"
                        className="p-3 text-right font-medium text-foreground"
                      >
                        Total benefit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {result.years.map((row) => (
                      <tr key={row.year}>
                        <th
                          scope="row"
                          className="p-3 font-medium text-foreground"
                        >
                          Year {row.year}
                        </th>
                        <td className="p-3 text-muted-foreground">
                          {row.effectiveResolutionRate}%
                        </td>
                        <td className="p-3 text-muted-foreground">
                          {usd(row.legacySoftwareCost)}
                        </td>
                        <td className="p-3 text-foreground">
                          {usd(row.platformSoftwareCost)}
                        </td>
                        <td className="p-3 text-muted-foreground">
                          {usd(row.productivityValue)}
                        </td>
                        <td className="p-3 text-right font-medium text-foreground">
                          {usd(row.totalNetBenefit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-foreground/20 bg-stone-50 font-medium tabular-nums dark:bg-ink-900">
                      <th scope="row" className="p-3 text-foreground">
                        3-Year Total
                      </th>
                      <td className="p-3 text-muted-foreground">—</td>
                      <td className="p-3 text-muted-foreground">
                        {usd(
                          result.years.reduce(
                            (sum, r) => sum + r.legacySoftwareCost,
                            0,
                          ),
                        )}
                      </td>
                      <td className="p-3 text-foreground">
                        {usd(result.threeYearPlatformCost)}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {usd(result.threeYearProductivityValue)}
                      </td>
                      <td className="p-3 text-right text-foreground">
                        {usd(result.threeYearTotalSavings)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button
              size="lg"
              className={cn(
                "rounded-none px-5",
                track("Start trial", "roi-calculator"),
              )}
              render={
                <a
                  href={`${links.signUp}?checkout=${result.recommendedTierId}-annual`}
                />
              }
            >
              Start 14-day free trial
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="rounded-none px-5"
              render={<a href="/contact-sales" />}
            >
              Review numbers with our team
            </Button>
          </div>
        </FrameMarked>
      </div>
    </div>
  );
}
