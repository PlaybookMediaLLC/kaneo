"use client";

import { brand } from "@kaneo/branding";
import { ArrowRight, KeyRound } from "lucide-react";
import { useMemo, useState } from "react";
import { FrameMarked } from "@/components/editorial";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { links } from "@/lib/home";
import { type Interval, usd } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import {
  computeFinComparison,
  FIN_DEFAULT_RESOLUTIONS,
  FIN_DEFAULT_SEATS,
  FIN_MAX_RESOLUTIONS,
  FIN_MIN_RESOLUTIONS,
  FIN_STEP_RESOLUTIONS,
  type FinCostComparison,
} from "./fin-cost-math";

const name = brand.name;

function formatPerResolution(amount: number): string {
  if (amount <= 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(3)}`;
}

function FinCostBreakdownCards({
  comparison,
  interval,
  byok,
}: {
  comparison: FinCostComparison;
  interval: Interval;
  byok: boolean;
}) {
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      <div className="border border-border bg-background p-5">
        <p className="eyebrow-mono">FIN AI ($0.99 / RESOLUTION)</p>
        <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-foreground">
          {usd(comparison.finAiMonthly)}
          <span className="text-sm font-normal text-muted-foreground">
            {" "}
            / mo
          </span>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {comparison.resolutions.toLocaleString("en-US")} resolutions × $0.99
          outcome fee — before Intercom helpdesk seats ($19–$132/seat/mo),
          Copilot ($29/seat/mo), or Pro add-ons.
        </p>
      </div>

      <div className="border border-foreground/30 bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow-mono text-foreground">
            {name.toUpperCase()} ({comparison.bestPlan.tierName.toUpperCase()})
          </p>
          <span className="bg-signal px-2 py-0.5 font-mono text-[10px] font-medium text-ink-950">
            Save {comparison.savingsPercent}%
          </span>
        </div>
        <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-foreground">
          {usd(comparison.bestPlan.totalMonthly)}
          <span className="text-sm font-normal text-muted-foreground">
            {" "}
            / mo
          </span>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {comparison.bestPlan.tierName} (
          {interval === "annual" ? "yearly" : "monthly"}, {comparison.seats}{" "}
          seats) ·{" "}
          {byok
            ? "Unlimited BYOK replies ($0 AI overage)"
            : `${comparison.bestPlan.includedReplies.toLocaleString("en-US")} included` +
              (comparison.bestPlan.extraAiCost > 0
                ? ` + ${usd(comparison.bestPlan.extraAiCost)} overage`
                : ", $0 overage")}{" "}
          · {formatPerResolution(comparison.effectivePerResolution)}/resolution
        </p>
      </div>
    </div>
  );
}

export function FinCostSlider() {
  const [resolutions, setResolutions] = useState(FIN_DEFAULT_RESOLUTIONS);
  const [interval, setInterval] = useState<Interval>("annual");
  const [byok, setByok] = useState(false);

  const comparison = useMemo(
    () =>
      computeFinComparison({
        resolutions,
        interval,
        byok,
        seats: FIN_DEFAULT_SEATS,
      }),
    [resolutions, interval, byok],
  );

  return (
    <FrameMarked
      tone="surface"
      className="mt-10 p-6 md:p-8"
      aria-labelledby="fin-cost-slider-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow-mono">LIVE COST COMPARISON</p>
          <h2
            id="fin-cost-slider-heading"
            className="mt-2 text-xl font-normal tracking-[-0.015em] text-foreground md:text-2xl"
          >
            Compare Fin&apos;s $0.99/resolution vs {name} at your volume
          </h2>
        </div>

        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex border border-border bg-background p-1 text-xs"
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

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label
              htmlFor="fin-resolutions-slider"
              className="text-sm font-medium text-foreground"
            >
              Monthly AI resolutions
            </label>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              {resolutions.toLocaleString("en-US")} / mo
            </span>
          </div>
          <input
            id="fin-resolutions-slider"
            type="range"
            min={FIN_MIN_RESOLUTIONS}
            max={FIN_MAX_RESOLUTIONS}
            step={FIN_STEP_RESOLUTIONS}
            value={resolutions}
            onChange={(event) => setResolutions(Number(event.target.value))}
            className="mt-3 h-2 w-full cursor-pointer accent-foreground"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
            <span>500</span>
            <span>10,000</span>
            <span>25,000</span>
            <span>50,000</span>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={byok}
          onClick={() => setByok((prev) => !prev)}
          className={cn(
            "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 border px-4 py-2.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            byok
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-background text-foreground hover:border-foreground/50",
          )}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
            Bring your own LLM key (BYOK)
          </span>
          <span className="font-mono uppercase">{byok ? "ON" : "OFF"}</span>
        </button>
      </div>

      <FinCostBreakdownCards
        comparison={comparison}
        interval={interval}
        byok={byok}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {comparison.tierBreakdowns.map((tier) => (
          <div
            key={tier.tierId}
            className={cn(
              "border px-4 py-3 text-xs",
              tier.isOptimal
                ? "border-foreground bg-background"
                : "border-border/70 bg-background/60 text-muted-foreground",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {tier.tierName}
              </span>
              {tier.isOptimal ? (
                <span className="font-mono text-[10px] uppercase text-foreground">
                  Lowest total
                </span>
              ) : null}
            </div>
            <p className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground">
              {usd(tier.totalMonthly)}/mo
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {tier.includedSeats !== null
                ? tier.extraSeats > 0
                  ? `${comparison.seats} seats · ${usd(tier.baseMonthly)} base + ${tier.extraSeats} extra`
                  : `${comparison.seats} seats · ${tier.includedSeats} included`
                : `${comparison.seats} seats · unlimited included`}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {byok
                ? "Unlimited BYOK replies"
                : `${tier.includedReplies.toLocaleString("en-US")} included`}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
        <p className="text-sm text-foreground">
          Estimated savings:{" "}
          <span className="font-mono font-medium tabular-nums">
            {usd(comparison.monthlySavings)}/mo
          </span>{" "}
          <span className="text-muted-foreground">
            ({usd(comparison.annualSavings)}/year vs Fin outcome fees alone)
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            className={`h-10 px-4 text-xs ${track("Start free", "fin-slider")}`}
            render={
              <a
                href={`${links.signUp}?checkout=${comparison.bestPlan.tierId}-${interval}`}
              />
            }
          >
            Start 14-day free trial
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
          <a
            href="/roi-calculator"
            className="link-quiet font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            Full 3-year ROI calculator →
          </a>
        </div>
      </div>
    </FrameMarked>
  );
}
