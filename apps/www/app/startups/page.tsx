import { brand } from "@kaneo/branding";
import { ArrowRight, Check, Code2, Cpu, Layers, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { Button } from "@/components/ui/button";
import { withSocialMetadata } from "@/lib/metadata";
import { tiers, usd } from "@/lib/pricing";

const name = brand.name;
const growthTier = tiers.find((t) => t.id === "growth");
const growthMonthly = growthTier?.price?.monthly ?? 40;

export const metadata: Metadata = withSocialMetadata({
  title: "Startup Program",
  description: `Early-stage startups get Year 1 of ${name} Growth free, 50% off Year 2, and 25% off Year 3 — with unlimited teammates, unlimited BYOK AI, and headless MCP & REST APIs.`,
  alternates: { canonical: "/startups" },
});

const applyBody = [
  "Company name & URL:",
  "Total funding raised (or bootstrapped):",
  "Team size:",
  "What you're building:",
].join("\n\n");

const applyMailto = `mailto:${brand.supportEmail}?subject=${encodeURIComponent(`${name} Startup Program application`)}&body=${encodeURIComponent(applyBody)}`;

const discountSchedule = [
  {
    year: "YEAR 1",
    discount: "100% off",
    priceLabel: "$0 / month",
    detail: `Full ${name} Growth plan (normally ${usd(growthMonthly)}/mo): 5,000 included AI replies/mo, unlimited teammates, custom help center domain, and zero branding.`,
    tone: "signal" as const,
  },
  {
    year: "YEAR 2",
    discount: "50% off",
    priceLabel: `${usd(Math.round(growthMonthly * 0.5))} / month`,
    detail:
      "Keep unlimited seats, all integrations, webhooks, MCP server, and BYOK AI while your support volume scales.",
    tone: "surface" as const,
  },
  {
    year: "YEAR 3",
    discount: "25% off",
    priceLabel: `${usd(Math.round(growthMonthly * 0.75))} / month`,
    detail:
      "Smooth ramp to standard flat pricing — still with zero per-seat fees and zero $0.99 per-resolution tax.",
    tone: "surface" as const,
  },
];

const eligibility = [
  {
    index: "01",
    title: "Under $5M raised",
    body: "Open to bootstrapped, pre-seed, and seed-stage software teams with less than $5M in total funding.",
  },
  {
    index: "02",
    title: "Fewer than 15 teammates",
    body: "Built for lean teams where founders, engineers, and early support leads all talk to customers directly.",
  },
  {
    index: "03",
    title: "New workspace",
    body: `Available to new paid ${name} workspaces applying with a company domain or active product URL.`,
  },
];

const workflows = [
  {
    icon: Cpu,
    title: "Go headless via MCP & REST",
    body: "Configure help centers, upload docs, run AI evals, and embed the widget directly from Claude Code, Cursor, or Codex over our MCP server and 960+ OpenAPI endpoints.",
  },
  {
    icon: Sparkles,
    title: "Unlimited BYOK AI from day one",
    body: "Start with 5,000 included monthly AI replies on Growth — or plug in your own OpenAI, Anthropic, or OpenRouter key for unlimited uncounted replies.",
  },
  {
    icon: Layers,
    title: "One loop instead of five SaaS bills",
    body: "Shared inbox, AI customer agent, help center, status page, feedback voting boards, public roadmap, changelog, and project boards live in one workspace.",
  },
  {
    icon: Code2,
    title: "Ship anywhere your users live",
    body: "Embed the web widget in React, Next.js, Vue, Svelte, or vanilla HTML, connect GitHub issues and email, or drop in native Swift, Android, Flutter, and React Native SDKs.",
  },
];

const startupFaqs = [
  {
    question: "What plan is included in the Startup Program?",
    answer: `Approved startups receive the ${name} Growth plan (unlimited teammates, 5,000 included AI replies/mo, custom help center domain, all integrations, REST API, webhooks, and MCP server) at 100% off in Year 1, 50% off in Year 2, and 25% off in Year 3.`,
  },
  {
    question: "Can bootstrapped founders apply without VC backing?",
    answer:
      "Yes. You do not need an accelerator or institutional investor — independent and bootstrapped teams under 15 people qualify on the exact same terms.",
  },
  {
    question:
      "Are extra AI replies or BYOK keys restricted on the startup plan?",
    answer:
      "No. You can plug in your own OpenAI, Anthropic, or OpenRouter key (BYOK) at $0 for unlimited uncounted replies, or buy extra $10/1,000 reply packs whenever you spike.",
  },
  {
    question: "How fast do applications get reviewed?",
    answer:
      "We review applications directly from product and engineering, typically within two business days. You can start on the 14-day free trial immediately while we activate your startup discount.",
  },
];

export default function StartupsPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <EditorialHero
          eyebrow="EARLY-STAGE STARTUP PROGRAM"
          title={`Startups get Year 1 of ${name} Growth free`}
          highlight="Year 1"
          description="Keep your whole team in one support-to-product workspace from your first ten customers — with unlimited teammates, grounded AI, and headless MCP & REST automation."
          primaryCta={{ href: applyMailto, label: "Apply for Startup Program" }}
          secondaryCta={{ href: "/contact-sales", label: "Ask a question" }}
          badges={[
            "Go headless via MCP & REST",
            "100% off Year 1 · 50% Year 2 · 25% Year 3",
            "Unlimited BYOK AI included",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow-mono">STARTUP PACKAGE</span>
                <span className="bg-signal px-2.5 py-1 font-mono text-[11px] font-medium text-ink-950">
                  GO HEADLESS VIA MCP &amp; REST
                </span>
              </div>
              <p className="mt-5 text-display-md text-foreground">
                $0 for your first 12 months
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Includes Growth tier features, unlimited seats, custom domain,
                and direct onboarding via Claude, Cursor, or Codex.
              </p>
              <ul className="mt-6 space-y-2.5 border-t border-border pt-5 text-sm">
                {[
                  "5,000 AI replies/mo included (+ unlimited BYOK)",
                  "Unlimited founders, engineers & support teammates",
                  "Inbox, Help Center, Status, Feedback, Roadmap & Projects",
                  "22+ MCP server tools & 960+ OpenAPI endpoints",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                    <span className="text-foreground/90">{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-border pt-5">
                <Button
                  size="lg"
                  className="w-full rounded-none"
                  render={<a href={applyMailto} />}
                >
                  Apply in 60 seconds
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </FrameMarked>
          }
        />

        <section aria-labelledby="discounts-title" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="THREE-YEAR RAMP"
              right="PREDICTABLE STARTUP PRICING"
              accent
            />
            <SectionSplitHeading
              id="discounts-title"
              lead="Built to grow with you"
              accent="without a surprise renewal cliff"
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {discountSchedule.map((tier) => (
                <FrameMarked
                  key={tier.year}
                  tone={tier.tone}
                  className="flex flex-col justify-between p-6 md:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="eyebrow-mono">{tier.year}</span>
                      <span className="bg-signal px-2 py-0.5 font-mono text-[11px] font-medium text-ink-950">
                        {tier.discount}
                      </span>
                    </div>
                    <p className="mt-5 text-display-sm tabular-nums text-foreground">
                      {tier.priceLabel}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {tier.detail}
                    </p>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="eligibility-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow left="ELIGIBILITY" right="THREE SIMPLE CRITERIA" />
            <SectionSplitHeading
              id="eligibility-title"
              lead="Who qualifies"
              description="No accelerator exclusivity or long pitch deck required."
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {eligibility.map((item) => (
                <FrameMarked
                  key={item.index}
                  tone="surface"
                  className="p-6 md:p-7"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {item.index}
                  </span>
                  <h3 className="mt-3 text-xl font-normal text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="startup-workflows-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="STARTUP WORKFLOWS"
              right="BUILT FOR LEAN ENGINEERING TEAMS"
            />
            <SectionSplitHeading
              id="startup-workflows-title"
              lead="Ship faster from customer signal"
              accent="without duct-taping five separate tools"
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {workflows.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="border border-border bg-stone-50 p-6 md:p-7 dark:bg-ink-900"
                  >
                    <span className="grid size-9 place-items-center border border-border bg-background">
                      <Icon
                        className="size-4 text-foreground"
                        aria-hidden="true"
                      />
                    </span>
                    <h3 className="mt-4 text-lg font-medium text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Startup Program FAQs"
          description={`Questions about eligibility or migration? Email ${brand.supportEmail}.`}
          items={startupFaqs}
        />

        <EditorialCta
          eyebrow="APPLY TODAY"
          title={`Put ${name} to work for your first 1,000 customers`}
          description="Send a short note with your company URL and team size, or launch your 14-day free trial right now."
          primaryCta={{ href: applyMailto, label: "Apply for Startup Program" }}
          secondaryCta={{ href: "/demo", label: "Try interactive demo" }}
        />
      </main>
      <Footer />
    </>
  );
}
