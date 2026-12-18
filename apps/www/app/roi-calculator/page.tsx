import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  MetricDotCard,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { RoiCalculator } from "@/components/roi-calculator/roi-calculator";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "ROI Calculator",
  description: `Model your 3-year software savings, reclaimed agent capacity, and ROI when switching from per-seat and per-resolution support stacks to ${name}.`,
  alternates: { canonical: "/roi-calculator" },
});

const faqs = [
  {
    question: "How does the calculator estimate software savings?",
    answer: `It compares public list seat prices and per-resolution AI charges from legacy helpdesks against ${name}'s published annual tiers (Starter $8/mo, Growth $32/mo, Business $96/mo), including $10 per 1,000 extra AI replies or $0 unlimited AI when BYOK is enabled.`,
  },
  {
    question: "How is reclaimed agent capacity calculated?",
    answer:
      "Each conversation resolved by the AI assistant saves an estimated 8 minutes of human triage, lookup, and reply time, converted into full-time equivalent capacity at 1,920 working hours per year and capped at your current team size.",
  },
  {
    question: "Why do Year 1, Year 2, and Year 3 resolution rates differ?",
    answer:
      "Year 1 models a conservative 85% ramp while your team connects knowledge sources and runs pre-launch evals. Year 2 reaches steady state (100%), and Year 3 reflects modest compounding (108%, capped at 90%) as the Teach Loop fills recurring knowledge gaps.",
  },
  {
    question: "Can I share my exact assumptions with finance or leadership?",
    answer:
      "Yes. Click Share calculation to copy a direct link that encodes your conversation volume, team size, salary assumption, resolution rate, current stack, and BYOK setting in the URL.",
  },
  {
    question:
      "Does this include savings from replacing separate feedback tools?",
    answer:
      "No — to keep the model conservative, it only compares support and AI costs. Consolidating standalone feedback boards, roadmap tools, changelogs, status pages, and project boards adds additional savings on top.",
  },
];

export default function RoiCalculatorPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <EditorialHero
          eyebrow="ROI CALCULATOR"
          title="Calculate your 3-year support & AI savings"
          highlight="3-year"
          description={`See what happens when you replace per-seat helpdesk licenses and $0.99/outcome AI billing with flat workspace pricing, grounded AI replies, and unlimited BYOK on ${name}.`}
          primaryCta={{ href: "#calculator", label: "Model your numbers" }}
          secondaryCta={{ href: "/pricing", label: "See full pricing" }}
          badges={[
            "Reads live plan prices",
            "Shareable URL snapshot",
            "Transparent Year 1–3 assumptions",
          ]}
        />

        <section id="calculator" className="py-16 md:py-24">
          <div className="container-site">
            <RoiCalculator />
          </div>
        </section>

        <section
          aria-labelledby="methodology-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="WHY THE MATH COMPOUNDS"
              right="TRANSPARENT BENCHMARKS"
            />
            <SectionSplitHeading
              id="methodology-title"
              lead="Three cost curves that disappear"
              accent="when support and product share one workspace"
              className="mt-6"
            />
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <MetricDotCard
                value="$0"
                label="Per-seat fees from Growth up"
                detail="Bring support, product, and engineering into the same queue without paying a seat license for every collaborator."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="$0.01"
                label="Extra AI reply pack ($10 / 1,000)"
                detail="Or connect your own OpenAI, Anthropic, or OpenRouter key for unlimited, uncounted replies at direct model cost."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="100%"
                label="Loop closed from ticket to changelog"
                detail="Every resolved request links to feedback, roadmap, and release notes so repeat questions shrink over time."
                fillRatio={0.8}
              />
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Calculator FAQs"
          description="Conservative, auditable assumptions you can share directly with your team."
          items={faqs}
        />

        <EditorialCta
          eyebrow="VERIFY WITH YOUR OWN DATA"
          title={`Run a 14-day trial with ${name}`}
          description="Connect your help center, run deterministic guardrails in draft mode, and measure your real resolution rate before turning on auto replies."
        />
      </main>
      <Footer />
    </>
  );
}
