import { brand } from "@kaneo/branding";
import { ArrowRight, BookOpen } from "lucide-react";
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
import { allBlueprintSections, blueprintChapters } from "@/lib/blueprint";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "The AI-First Support & Product Feedback Blueprint",
  description: `A 12-part operational handbook for building grounded AI customer support, deterministic eval gates, safe MCP actions, and closed-loop product feedback with ${name}.`,
  alternates: { canonical: "/blueprint" },
});

const faqs = [
  {
    question: "Who is this blueprint written for?",
    answer:
      "Heads of Support, Product Managers, Support Engineers, and CTOs moving from fragmented helpdesk + voting stacks to a unified, eval-driven AI support and product feedback operation.",
  },
  {
    question: "Do I need to read the 12 sections in order?",
    answer:
      "No. Chapter 01 focuses on strategy and readiness, Chapter 02 covers hands-on knowledge hygiene, guardrails, evals, and MCP approvals, and Chapter 03 covers scaling feedback loops, multi-brand portals, BYOK economics, and security governance. Jump straight to the stage you are operating in.",
  },
  {
    question: `Are the patterns specific to ${name}, or generally applicable?`,
    answer: `Every architectural principle — hard retrieval gates, audience ceilings, draft-first rollouts, single-use tool approvals, and closed-loop release notifications — applies broadly to modern support engineering, with concrete examples grounded in shipped ${name} capabilities.`,
  },
];

export default function BlueprintHubPage() {
  const first = allBlueprintSections[0];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="HANDBOOK · 3 CHAPTERS · 12 PLAYBOOKS"
          title="The AI-First Support & Product Feedback Blueprint"
          highlight="Blueprint"
          description={`A practical field manual for designing grounded AI customer support, passing deterministic pre-launch evals, governing MCP actions, and closing the product feedback loop on ${name}.`}
          primaryCta={{
            href: first
              ? `/blueprint/${first.chapterSlug}/${first.slug}`
              : "/blueprint/introducing/why-unified-support",
            label: "Start Chapter 01",
          }}
          secondaryCta={{
            href: "/research",
            label: "Read AI engineering research",
          }}
          badges={[
            `${blueprintChapters.length} structured chapters`,
            `${allBlueprintSections.length} actionable sections`,
            "Checklists & rollout playbooks included",
          ]}
        />

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="CHAPTER OVERVIEW"
              right="INTRODUCING · LAUNCHING · SCALING"
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Three phases from first audit"
              accent="to closed-loop operations at scale"
            />

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {blueprintChapters.map((chapter) => (
                <FrameMarked
                  key={chapter.slug}
                  tone="surface"
                  className="flex flex-col justify-between p-7"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="eyebrow-mono text-foreground">
                        CHAPTER {chapter.number}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {chapter.sections.length} sections
                      </span>
                    </div>
                    <h2 className="mt-4 text-2xl font-normal text-foreground">
                      {chapter.title}
                    </h2>
                    <p className="mt-2 text-sm font-medium text-foreground/80">
                      {chapter.subtitle}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {chapter.description}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-border pt-4">
                    <a
                      href={`#chapter-${chapter.slug}`}
                      className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      Jump to Chapter {chapter.number}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site space-y-16">
            {blueprintChapters.map((chapter) => (
              <div
                key={chapter.slug}
                id={`chapter-${chapter.slug}`}
                className="scroll-mt-24"
              >
                <SectionEyebrow
                  left={`CHAPTER ${chapter.number} · ${chapter.title.toUpperCase()}`}
                  right={`${chapter.sections.length} PLAYBOOKS`}
                />
                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  {chapter.sections.map((section) => (
                    <a
                      key={section.slug}
                      href={`/blueprint/${section.chapterSlug}/${section.slug}`}
                      className="group flex flex-col justify-between border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/50 dark:bg-ink-900"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-medium text-foreground">
                            {section.number}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                              {section.badge}
                            </span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {section.readingMinutes} min
                            </span>
                          </div>
                        </div>
                        <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                          {section.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {section.summary}
                        </p>
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
                        <BookOpen className="size-3.5" aria-hidden="true" />
                        Read playbook
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <PageFaqSection
          title="Blueprint FAQs"
          description="How to apply this handbook to your support and product organization."
          items={faqs}
        />

        <EditorialCta
          eyebrow="PUT THE BLUEPRINT INTO PRACTICE"
          title={`Launch your evaluated AI support stack on ${name}`}
          description="Start a 14-day free trial in draft mode, or partner with our engineers for guided migration and eval setup."
          primaryCta={{
            href: "/deployment-services",
            label: "Deployment services",
          }}
          secondaryCta={{
            href: "/customers",
            label: "See reference architectures",
          }}
        />
      </main>
      <Footer />
    </>
  );
}
