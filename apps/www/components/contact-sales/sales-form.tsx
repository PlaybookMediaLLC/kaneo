"use client";

import { brand } from "@kaneo/branding";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Mail } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "@/components/landing/copy-button";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const TEAM_SIZES = ["1–10", "11–50", "51–200", "200+"] as const;
const HELPDESKS = [
  "Intercom",
  "Zendesk",
  "Help Scout",
  "Freshdesk",
  "GitHub / Email",
  "Other / Starting fresh",
] as const;

const FOCUS_OPTIONS = [
  "AI Customer Agent & deterministic guardrails",
  "Dedicated EU Enterprise instance & OAuth SSO",
  "Migration from current helpdesk",
  "Multi-brand portals & custom domains",
  "Custom AI reply volume or BYOK setup",
] as const;

type Step = 1 | 2 | 3;

export function SalesForm({ bookingUrl }: { bookingUrl?: string }) {
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [teamSize, setTeamSize] =
    useState<(typeof TEAM_SIZES)[number]>("11–50");
  const [helpdesk, setHelpdesk] =
    useState<(typeof HELPDESKS)[number]>("Intercom");
  const [focusAreas, setFocusAreas] = useState<string[]>([FOCUS_OPTIONS[0]]);
  const [notes, setNotes] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const step2HeadingRef = useRef<HTMLHeadingElement>(null);
  const step3HeadingRef = useRef<HTMLHeadingElement>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (step === 1) {
      emailInputRef.current?.focus();
    } else if (step === 2) {
      step2HeadingRef.current?.focus();
    } else {
      step3HeadingRef.current?.focus();
    }
  }, [step]);

  const toggleFocus = (option: string) => {
    setFocusAreas((prev) =>
      prev.includes(option)
        ? prev.filter((item) => item !== option)
        : [...prev, option],
    );
  };

  const handleContinue = () => {
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Enter a valid work email address to continue.");
      emailInputRef.current?.focus();
      return;
    }
    setEmailError(null);
    setStep(2);
  };

  const summaryText = useMemo(() => {
    const lines = [
      `Work email: ${email.trim()}`,
      `Team size: ${teamSize}`,
      `Current helpdesk: ${helpdesk}`,
      `Priorities: ${focusAreas.length > 0 ? focusAreas.join(", ") : "General walkthrough"}`,
    ];
    if (notes.trim()) {
      lines.push(`Notes: ${notes.trim()}`);
    }
    return lines.join("\n");
  }, [email, teamSize, helpdesk, focusAreas, notes]);

  const mailtoHref = useMemo(() => {
    const subject = `${brand.name} sales inquiry (${teamSize} team · ${helpdesk})`;
    return `mailto:${brand.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(summaryText)}`;
  }, [teamSize, helpdesk, summaryText]);

  const bookingHref = useMemo(() => {
    if (!bookingUrl) return null;
    try {
      const url = new URL(bookingUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return null;
      }
      if (email.trim()) url.searchParams.set("email", email.trim());
      url.searchParams.set("notes", summaryText);
      return url.toString();
    } catch {
      return null;
    }
  }, [bookingUrl, email, summaryText]);

  return (
    <div>
      <div className="flex items-center justify-between border-b border-border pb-4">
        <span
          aria-live="polite"
          aria-atomic="true"
          className="eyebrow-mono inline-flex items-center gap-2"
        >
          <span
            aria-hidden="true"
            className="inline-block size-1.5 bg-signal"
          />
          {step === 3 ? "READY TO CONNECT" : `STEP ${step} OF 2`}
        </span>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[1, 2].map((num) => (
            <span
              key={num}
              className={cn(
                "h-1.5 w-8 transition-colors",
                step >= num ? "bg-foreground dark:bg-signal" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      {step === 1 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleContinue();
          }}
          className="mt-6 space-y-6"
          noValidate
        >
          <div>
            <label
              htmlFor="sales-email"
              className="block text-sm font-medium text-foreground"
            >
              Work email
            </label>
            <input
              ref={emailInputRef}
              id="sales-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              aria-describedby={emailError ? "sales-email-error" : undefined}
              aria-invalid={Boolean(emailError)}
              className="mt-2 h-11 w-full border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            {emailError && (
              <p
                id="sales-email-error"
                className="mt-1.5 text-xs text-destructive-foreground"
                role="alert"
              >
                {emailError}
              </p>
            )}
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Team size
            </legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TEAM_SIZES.map((size) => {
                const selected = teamSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTeamSize(size)}
                    className={cn(
                      "min-h-10 cursor-pointer border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      selected
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Current helpdesk or support tool
            </legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {HELPDESKS.map((tool) => {
                const selected = helpdesk === tool;
                return (
                  <button
                    key={tool}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setHelpdesk(tool)}
                    className={cn(
                      "min-h-10 cursor-pointer border px-3 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      selected
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <Button type="submit" size="lg" className="h-11 w-full rounded-none">
            Continue to scope
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>
      )}

      {step === 2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep(3);
          }}
          className="mt-6 space-y-6"
        >
          <h2 ref={step2HeadingRef} tabIndex={-1} className="sr-only">
            Step 2 of 2: Scope and priorities
          </h2>
          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              What would you like to cover?
            </legend>
            <div className="mt-3 space-y-2">
              {FOCUS_OPTIONS.map((option) => {
                const checked = focusAreas.includes(option);
                return (
                  <label
                    key={option}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors",
                      checked
                        ? "border-foreground bg-background text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFocus(option)}
                      className="size-4 accent-foreground"
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="sales-notes"
              className="block text-sm font-medium text-foreground"
            >
              Anything else we should prepare?{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <textarea
              id="sales-notes"
              rows={3}
              placeholder="Monthly ticket volume, custom domain count, target launch window..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-2 w-full border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setStep(1)}
              className="h-11 rounded-none px-4"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back
            </Button>
            <Button
              type="submit"
              size="lg"
              className="h-11 flex-1 rounded-none"
            >
              Prepare handoff
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      )}

      {step === 3 && (
        <div className="mt-6 space-y-5">
          <div className="flex items-start gap-3 border border-foreground/25 bg-background p-4">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center bg-signal text-ink-950">
              <Check className="size-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2
                ref={step3HeadingRef}
                tabIndex={-1}
                className="text-sm font-medium text-foreground focus:outline-none"
              >
                Your brief is ready
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {bookingHref
                  ? "Jump straight into our calendar with your context attached, or open your prefilled email."
                  : "Open your prefilled email below or copy the summary directly into your preferred mail client."}
              </p>
            </div>
          </div>

          <pre className="overflow-x-auto whitespace-pre-wrap border border-border bg-background p-4 font-mono text-xs leading-relaxed text-muted-foreground">
            {summaryText}
          </pre>

          <div className="space-y-3">
            {bookingHref && (
              <Button
                size="lg"
                className={`h-11 w-full rounded-none ${track("Talk to us", "sales-booking")}`}
                render={<a href={bookingHref} />}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                Book call with this brief
              </Button>
            )}
            <Button
              size="lg"
              variant={bookingHref ? "outline" : "default"}
              className={`h-11 w-full rounded-none ${track("Talk to us", "sales-email")}`}
              render={<a href={mailtoHref} />}
            >
              <Mail className="size-4" aria-hidden="true" />
              Open prefilled email to {brand.supportEmail}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-background px-3.5 py-2.5">
            <CopyButton text={summaryText} label="Copy brief" />
            <CopyButton text={brand.supportEmail} label="Copy email" />
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Edit answers
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
