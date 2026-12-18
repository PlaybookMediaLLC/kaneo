import { brand } from "@kaneo/branding";
import { ArrowRight, Check } from "lucide-react";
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
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: `Careers at ${name}`,
  description: `Engineering, AI systems, and design engineering interest areas at ${name} (PlaybookMedia LLC). Learn how we build, verify, and ship software.`,
  alternates: { canonical: "/careers" },
});

const culturePillars = [
  {
    number: "01",
    title: "Small, high-ownership builders",
    body: "Engineers own features end-to-end across PostgreSQL schema design, Hono API routes, React interfaces, and verification evidence. Fewer handoffs mean faster iteration and cleaner architecture.",
  },
  {
    number: "02",
    title: "Verification is part of the craft",
    body: "We test AI pipelines with real disposable databases, enforce PostgreSQL RLS at the engine layer, and back architectural changes with automated guardrails and regression proofs rather than hoping CI catches drift.",
  },
  {
    number: "03",
    title: "Customer Zero discipline",
    body: `We use ${name} every day to manage our own support, feedback boards, roadmaps, and engineering tasks. Friction we feel directly gets fixed at the root cause.`,
  },
  {
    number: "04",
    title: "Writing-first, async-friendly collaboration",
    body: "Clear architectural decision records, concise pull requests, and well-scoped specifications replace bloated status meetings so builders get long blocks of deep work.",
  },
];

const interestAreas = [
  {
    id: "full-stack-typescript",
    discipline: "Engineering",
    title: "Full-Stack TypeScript",
    stack: "TypeScript · Hono · Drizzle · PostgreSQL · React · TanStack Query",
    summary:
      "Design and ship core workspace features spanning our unified support inbox, PostgreSQL RLS data models, OpenAPI contracts, real-time WebSocket updates, and high-speed React interfaces.",
    focus: [
      "Keep hot queries bounded and indexed with predictable p95 latencies",
      "Own end-to-end contracts from Zod schemas to typed web & mobile clients",
      "Build multi-brand portals, automation workflows, and external integrations",
    ],
  },
  {
    id: "ai-systems-and-evals",
    discipline: "Applied AI",
    title: "AI Systems & Evals",
    stack:
      "Vercel AI SDK · pgvector · MCP · Deterministic Guardrails · Eval Harnesses",
    summary:
      "Push the frontier of verifiable, deterministic AI customer support — expanding our retrieval engine, citation guards, 14-suite live evaluation harness, named skills, and safe MCP tool execution.",
    focus: [
      "Design measurable eval bars and zero-tolerance safety invariants across models",
      "Optimize hybrid lexical + vector retrieval and fast/deep model routing economics",
      "Harden human-in-the-loop approval flows and prompt-injection defenses",
    ],
  },
  {
    id: "design-engineering",
    discipline: "Design & UI",
    title: "Design Engineering",
    stack: "React · Tailwind CSS · Base UI · Accessibility · Motion Craft",
    summary:
      "Craft fast, calm, keyboard-first interfaces across the teammate workspace, embeddable customer widgets, native mobile patterns, and editorial marketing experiences.",
    focus: [
      "Build crisp, accessible component systems with zero layout jank",
      "Sweat micro-interactions, empty states, loading states, and dark/light contrast",
      "Translate complex AI guardrails and eval traces into clear visual tools",
    ],
  },
];

const faqs = [
  {
    question:
      "Are you hiring for specific rigid headcount slots or open to strong generalists?",
    answer:
      "We keep an intentionally small, senior-caliber engineering and design team and review strong introductions year-round across the three interest areas listed above.",
  },
  {
    question: "What should I include when reaching out?",
    answer:
      "Send a short note with links to software you have built, code or design artifacts you are proud of, and which engineering or product problem on this site excites you most. No lengthy cover letter required.",
  },
  {
    question: "How does your interview process work?",
    answer:
      "We prefer practical engineering and design conversations grounded in real systems you have shipped, followed by a focused, paid or collaborative technical pairing exercise — never trivia whiteboard puzzles.",
  },
];

export default function CareersPage() {
  const applyHref = `mailto:${brand.supportEmail}?subject=${encodeURIComponent(
    `Careers interest — ${name}`,
  )}`;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="CAREERS · PLAYBOOKMEDIA LLC"
          title="Build verifiable software for support and product teams"
          highlight="verifiable software"
          description={`We are a small, engineering-driven team building ${name}: fast TypeScript APIs, PostgreSQL RLS, deterministic AI guardrails, and calm interfaces used by real teams every day.`}
          primaryCta={{ href: applyHref, label: "Introduce yourself" }}
          secondaryCta={{ href: "/about", label: "Read how we think" }}
          badges={[
            "High ownership, low bureaucracy",
            "Async, writing-first workflow",
            "Ship real systems, not slide decks",
          ]}
        />

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="HOW WE BUILD"
              right="ENGINEERING CULTURE"
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Craft, speed, and proof"
              accent="over process theater"
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {culturePillars.map((item) => (
                <FrameMarked
                  key={item.number}
                  tone="surface"
                  className="p-7 md:p-8"
                >
                  <span className="eyebrow-mono text-foreground">
                    {item.number}
                  </span>
                  <h3 className="mt-3 text-xl font-normal tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="OPEN INTEREST AREAS"
              right={`${interestAreas.length} TRACKS`}
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Where we love meeting builders"
              accent="who care deeply about systems and polish"
            />

            <div className="mt-10 space-y-6">
              {interestAreas.map((area) => {
                const areaMailto = `mailto:${brand.supportEmail}?subject=${encodeURIComponent(
                  `Interest: ${area.title} — ${name}`,
                )}`;
                return (
                  <FrameMarked
                    key={area.id}
                    tone="surface"
                    className="p-7 md:p-9"
                  >
                    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
                      <div>
                        <span className="eyebrow-mono text-foreground">
                          {area.discipline.toUpperCase()}
                        </span>
                        <h3 className="mt-2 text-2xl font-normal tracking-tight text-foreground">
                          {area.title}
                        </h3>
                        <p className="mt-2 font-mono text-xs text-muted-foreground">
                          {area.stack}
                        </p>
                        <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                          {area.summary}
                        </p>
                        <div className="mt-6">
                          <a
                            href={areaMailto}
                            className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
                          >
                            Reach out about {area.title}
                            <ArrowRight
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </a>
                        </div>
                      </div>

                      <div className="border-t border-border pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                        <p className="eyebrow-mono text-foreground">
                          WHAT YOU WOULD OWN
                        </p>
                        <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                          {area.focus.map((point) => (
                            <li
                              key={point}
                              className="flex items-start gap-2.5"
                            >
                              <Check
                                className="mt-0.5 size-4 shrink-0 text-foreground"
                                aria-hidden="true"
                              />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </FrameMarked>
                );
              })}
            </div>
          </div>
        </section>

        <PageFaqSection title="Careers FAQs" items={faqs} />

        <EditorialCta
          eyebrow="DIRECT CONTACT"
          title="Want to build the next generation of grounded support?"
          description={`Email us directly at ${brand.supportEmail} with what you have built, links to your work, and what you want to tackle next.`}
          primaryCta={{ href: applyHref, label: `Email ${brand.supportEmail}` }}
          secondaryCta={{
            href: "/research",
            label: "Read our engineering notes",
          }}
        />
      </main>
      <Footer />
    </>
  );
}
