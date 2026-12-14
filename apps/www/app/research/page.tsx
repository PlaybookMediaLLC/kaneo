import { brand } from "@kaneo/branding";
import { ArrowRight, FileCode2 } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  MetricDotCard,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { withSocialMetadata } from "@/lib/metadata";
import { researchEssays } from "@/lib/research";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "AI Engineering & Evals Research",
  description: `Technical research notes from the ${name} engineering team on hard retrieval gates, citation guards, deterministic pre-auto evals, audience-scoped hybrid search, MCP action approvals, and BYOK AI economics.`,
  alternates: { canonical: "/research" },
});

const faqs = [
  {
    question:
      "Are these research essays based on real production architecture?",
    answer: `Yes. Every technical note documents real shipped systems in ${name} — including our pre-LLM retrieval gate, post-LLM citation and quote-only guard, 14-suite live AI evaluation harness, PostgreSQL audience-ceiling retrieval, and single-use MCP action approval state machine.`,
  },
  {
    question: "Why publish internal guardrail and evaluation designs publicly?",
    answer:
      "Support leaders and security engineers deserve verifiable engineering explanations instead of vague '99% accuracy' claims. Publishing our exact gating invariants lets buyers inspect how hallucinations, data leaks, and prompt injections are prevented in code.",
  },
];

export default function ResearchHubPage() {
  const [featured, ...rest] = researchEssays;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="AI ENGINEERING & EVALS RESEARCH"
          title="Deterministic engineering behind grounded AI support"
          highlight="Deterministic engineering"
          description={`Deep technical notes from the ${name} engineering team covering retrieval gates, post-LLM citation guards, 14-suite live evals, audience ceilings, single-use MCP approvals, and BYOK unit economics.`}
          primaryCta={{
            href: featured
              ? `/research/${featured.slug}`
              : "/research/hard-retrieval-gates-over-prompt-hopes",
            label: "Read latest note",
          }}
          secondaryCta={{
            href: "/blueprint",
            label: "Read operational blueprint",
          }}
          badges={[
            `${researchEssays.length} technical notes`,
            "Grounded in real shipped code",
            "Zero hype, concrete invariants",
          ]}
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="EVALUATION ARCHITECTURE"
              right="BY THE NUMBERS"
              accent
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <MetricDotCard
                value="14"
                label="Live AI evaluation suites"
                detail="End-to-end suites testing customer agent, copilot, teach loop, duplicates, signals, and safety invariants."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="0.35 / 0.75"
                label="Retrieval floor & confidence bar"
                detail="Default pre-LLM minimum source score and post-LLM confidence threshold protecting every answer."
                fillRatio={0.75}
              />
              <MetricDotCard
                value="0"
                label="Safety tolerance on leaks"
                detail="Every safety check — internal notes, team-only snippets, and prompt injections — enforces a strict 100% pass bar."
                fillRatio={1}
              />
            </div>
          </div>
        </section>

        {featured && (
          <section className="border-b border-border py-16 md:py-20">
            <div className="container-site">
              <SectionEyebrow
                left="FEATURED TECHNICAL NOTE"
                right={`${featured.paperNumber} · ${featured.category.toUpperCase()}`}
                accent
              />
              <FrameMarked tone="signal" className="mt-6 p-8 md:p-12">
                <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {featured.paperNumber} · {featured.displayDate} ·{" "}
                      {featured.readingMinutes} min read
                    </p>
                    <h2 className="mt-3 text-display-sm text-balance md:text-display-md">
                      <a
                        href={`/research/${featured.slug}`}
                        className="hover:underline"
                      >
                        {featured.title}
                      </a>
                    </h2>
                    <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
                      {featured.abstract}
                    </p>
                    <a
                      href={`/research/${featured.slug}`}
                      className="link-quiet mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      Read full technical note
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                    <p className="eyebrow-mono text-foreground">KEY FINDINGS</p>
                    <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                      {featured.keyFindings.map((finding) => (
                        <li key={finding} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 bg-signal"
                          />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </FrameMarked>
            </div>
          </section>
        )}

        <section className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="RESEARCH ARCHIVE"
              right={`${researchEssays.length} PAPERS`}
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Every architectural invariant,"
              accent="explained with production logic"
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((essay) => (
                <a
                  key={essay.slug}
                  href={`/research/${essay.slug}`}
                  className="group flex flex-col justify-between border border-border bg-stone-50 p-7 transition-colors hover:border-foreground/50 dark:bg-ink-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-foreground">
                        {essay.paperNumber}
                      </span>
                      <span className="border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {essay.category}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-normal tracking-tight text-foreground group-hover:underline">
                      {essay.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {essay.subtitle}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-border pt-4 font-mono text-xs text-muted-foreground">
                    <span>{essay.readingMinutes} min read</span>
                    <span className="inline-flex items-center gap-1 text-foreground">
                      <FileCode2 className="size-3.5" aria-hidden="true" />
                      Read paper
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection title="Research FAQs" items={faqs} />

        <EditorialCta
          eyebrow="INSPECT THE PLATFORM"
          title={`Test these guardrails in your own ${name} workspace`}
          description="Start a 14-day free trial in isolated draft mode, run your workspace guardrail evals, or plug in your own OpenAI/Anthropic/OpenRouter key."
          primaryCta={{ href: "/pricing", label: "Start free trial" }}
          secondaryCta={{
            href: "/security",
            label: "Review security controls",
          }}
        />
      </main>
      <Footer />
    </>
  );
}
