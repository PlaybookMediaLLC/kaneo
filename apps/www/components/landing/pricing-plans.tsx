"use client";

import NumberFlow from "@number-flow/react";
import { Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { type Interval, tiers, usd, yearlyDiscount } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const APP_URL = "https://cloud.kaneo.app";

// The four tiers side by side, with a monthly or yearly switch. Each trial button carries the
// tier and interval to sign-up (`?checkout=<tier>-<interval>`); the app ignores values it
// doesn't sell yet and starts a plain trial.
export function PricingPlans() {
  const [interval, setInterval] = useState<Interval>("annual");

  return (
    <div>
      <div
        role="group"
        aria-label="Billing period"
        className="inline-flex rounded-full border bg-card p-1 text-sm"
      >
        {(["monthly", "annual"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setInterval(value)}
            aria-pressed={interval === value}
            className={cn(
              "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              interval === value
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {value === "monthly" ? "Monthly" : "Yearly"}
            {value === "annual" && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  interval === value
                    ? "bg-background/15"
                    : "bg-foreground/10 text-foreground",
                )}
              >
                {yearlyDiscount}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-2 xl:grid-cols-4">
        {tiers.map((tier) => {
          const price = tier.price?.[interval];
          const href =
            tier.cta.href ??
            `${APP_URL}/auth/sign-up?checkout=${tier.id}-${interval}`;
          return (
            <article
              key={tier.id}
              id={tier.id}
              className={cn(
                "relative flex min-w-0 flex-col p-6",
                tier.recommended ? "bg-card" : "bg-background",
              )}
            >
              <div className="flex min-h-7 items-center justify-between gap-3">
                <h2 className="text-[17px]">{tier.name}</h2>
                {tier.recommended && (
                  <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                    Recommended
                  </span>
                )}
              </div>
              <p className="mt-1 min-h-[2lh] text-[14px] text-muted-foreground">
                {tier.tagline}
              </p>

              {/* A fixed-height row anchored to the bottom lines up every plan's price, Custom included. */}
              <div className="mt-8 flex h-16 items-end">
                {price === undefined ? (
                  // NumberFlow pads its box by 0.25em for the rolling mask; match it.
                  <span className="pb-[0.25em] text-5xl leading-none tracking-[-0.03em]">
                    Custom
                  </span>
                ) : (
                  <div className="flex items-baseline gap-x-2">
                    <NumberFlow
                      value={price}
                      locales="en-US"
                      format={{
                        style: "currency",
                        currency: "USD",
                        maximumFractionDigits: 0,
                      }}
                      transformTiming={{
                        duration: 250,
                        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                      }}
                      respectMotionPreference
                      className="text-5xl tracking-[-0.03em] tabular-nums"
                    />
                    <span className="text-sm text-muted-foreground">
                      / month
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-1.5 min-h-5 text-sm text-muted-foreground">
                {tier.price === null
                  ? "Priced for your volume"
                  : interval === "annual"
                    ? `${usd(tier.price.annual * 12)} billed yearly`
                    : "Billed monthly"}
              </p>

              <p className="mt-6 flex items-center justify-between border-y py-3 text-[14px]">
                <span className="text-muted-foreground">
                  AI replies a month
                </span>
                <span className="tabular-nums">{tier.aiReplies}</span>
              </p>

              <Button
                variant={tier.recommended ? "default" : "outline"}
                size="lg"
                className={cn(
                  "mt-6 h-11 w-full rounded-full text-[14px]",
                  track(
                    tier.price ? "Start trial" : "Talk to us",
                    `pricing-${tier.id}`,
                  ),
                )}
                render={<a href={href} />}
              >
                {tier.cta.label}
              </Button>

              <p className="mt-8 text-[13px] text-muted-foreground">
                {tier.inherits
                  ? `Everything in ${tier.inherits}, plus`
                  : "Includes"}
              </p>
              <ul className="mt-3 flex-1 space-y-2.5 text-sm">
                {tier.highlights.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-foreground/70"
                    />
                    <span className="text-foreground/90">{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </div>
  );
}
