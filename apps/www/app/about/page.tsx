import { brand } from "@kaneo/branding";
import { ArrowRight, Check } from "lucide-react";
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

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: `About ${name}`,
  description: `Learn about the mission, product principles, architecture pillars, and company behind ${name} — built by PlaybookMedia LLC to unite customer support, grounded AI, and product delivery.`,
  alternates: { canonical: "/about" },
});

const principles = [
  {
    number: "01",
    title: "Support and product belong in one workspace",
    body: "When support tickets live separately from feedback boards, roadmaps, and engineering tasks, teams lose context at every handoff. Unifying them ensures customer conversations directly shape what ships — and customers hear back when it does.",
  },
  {
    number: "02",
    title: "Deterministic guardrails over prompt hopes",
    body: "Customer-facing AI must be engineered with the same rigor as billing or authentication. Hard retrieval gates, post-LLM citation checks, quote-only decline topics, and pre-auto eval gates belong in deterministic code.",
  },
  {
    number: "03",
    title: "Pricing should never punish collaboration or automation",
    body: "Per-seat taxes keep engineers out of the support queue, and $0.99-per-outcome fees penalize teams for writing better documentation. Flat tiers with unlimited teammates from Growth up and unlimited BYOK align incentives cleanly.",
  },
  {
    number: "04",
    title: "Open surfaces for engineers and coding agents",
    body: "Modern teams automate workflows from CI/CD pipelines and AI coding assistants. A complete OpenAPI REST surface, published MCP server, remote MCP connectors, and machine-readable onboarding endpoints make every capability programmable.",
  },
];

const architecturePillars = [
  {
    eyebrow: "ISOLATION",
    title: "PostgreSQL Row-Level Security",
    body: "Every workspace's conversations, articles, feedback posts, and embeddings are isolated inside PostgreSQL via Row-Level Security — backed by role-based permissions, expiring API keys, and immutable audit logs.",
  },
  {
    eyebrow: "GROUNDING",
    title: "Hybrid Retrieval + 14 Live Eval Suites",
    body: "Lexical and vector retrieval enforce audience ceilings (`public` vs. `team`) directly in SQL, paired with a mandatory pre-auto guardrail eval gate and 14 live evaluation suites.",
  },
  {
    eyebrow: "OMNICHANNEL",
    title: "Web, Email, Portal, GitHub, Slack & 4 Mobile SDKs",
    body: "Every channel feeds one shared inbox with live presence, collision protection, SLAs, macros, and DAG automation — plus native Swift, Android, Flutter, and React Native SDKs.",
  },
  {
    eyebrow: "CLOSED LOOP",
    title: "Ticket → Vote → Roadmap → Verified Release",
    body: "Autopilot spots product demand inside support threads, merges duplicates with embeddings, links requests to engineering tasks, and notifies every requester automatically when a changelog release publishes.",
  },
];

const timeline = [
  {
    period: "Foundation",
    title: "Started with fast project boards and clean engineering workflows",
    body: "Built around a lean TypeScript, React, Hono, and PostgreSQL core designed for speed, low latency, and predictable operations.",
  },
  {
    period: "Unified Support",
    title:
      "Expanded into shared inbox, help center, status pages, and feedback",
    body: "Closed the gap between engineering teams and customers by bringing omnichannel queues, public portals, feedback boards, roadmaps, and verified releases into the same workspace.",
  },
  {
    period: "Grounded AI & Evals",
    title: "Engineered deterministic guardrails, skills, eval gates, and MCP",
    body: "Shipped hard retrieval gates, post-LLM citation guards, quote-only decline topics, mandatory pre-auto guardrail evals, remote MCP connectors with single-use approval tokens, and unlimited BYOK.",
  },
  {
    period: "Today",
    title:
      "Operating as Customer Zero and scaling cloud & Enterprise EU deployments",
    body: `PlaybookMedia LLC builds and operates ${name} as a managed cloud platform and dedicated EU Enterprise service, with transparent pricing and verifiable engineering standards.`,
  },
];

const faqs = [
  {
    question: `Who builds and operates ${name}?`,
    answer: `${name} is built and operated by PlaybookMedia LLC, an independent software company focused on developer-grade customer support, grounded AI guardrails, and product delivery tooling.`,
  },
  {
    question: `Where is ${name} hosted?`,
    answer: `${name} runs as a managed cloud service, with dedicated EU hosting instances available on Enterprise plans for organizations with regional residency requirements.`,
  },
  {
    question:
      "How can we contact the team for press, security, or partnerships?",
    answer: `Reach our team directly via /support, review our brand assets at /press, or connect with engineering through /contact-sales.`,
  },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow={`ABOUT ${name.toUpperCase()} · PLAYBOOKMEDIA LLC`}
          title="Support and product belong in one workspace"
          highlight="one workspace"
          description={`We build ${name} so software teams can resolve customer questions with deterministic AI guardrails, capture real product demand, and automatically notify every customer when their request ships.`}
          primaryCta={{
            href: "/customers/customer-zero",
            label: "Read Customer Zero",
          }}
          secondaryCta={{ href: "/careers", label: "Explore careers" }}
          badges={[
            "Built by PlaybookMedia LLC",
            "Managed cloud + Enterprise EU",
            "Engineering-first product culture",
          ]}
        />

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="PRODUCT PRINCIPLES"
              right="HOW WE THINK"
              accent
            />
            <SectionSplitHeading
              className="mt-6"
              lead="Four convictions that shape"
              accent="every route, schema, and guardrail we ship"
            />

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {principles.map((item) => (
                <FrameMarked
                  key={item.number}
                  tone="surface"
                  className="p-7 md:p-8"
                >
                  <span className="eyebrow-mono text-foreground">
                    PRINCIPLE {item.number}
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

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="ARCHITECTURE PILLARS"
              right="BUILT FOR VERIFIABLE SCALE"
            />
            <SectionSplitHeading
              className="mt-6"
              lead="One coherent engineering stack"
              accent="from database RLS to native SDKs"
            />

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {architecturePillars.map((pillar) => (
                <div
                  key={pillar.title}
                  className="border border-border bg-stone-50 p-6 dark:bg-ink-900"
                >
                  <p className="eyebrow-mono text-foreground">
                    {pillar.eyebrow}
                  </p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <MetricDotCard
                value="960+"
                label="OpenAPI REST operations"
                detail="Every workspace surface is typed, Zod-validated, and documented interactively."
                fillRatio={0.95}
              />
              <MetricDotCard
                value="14"
                label="Live AI eval suites"
                detail="Continuous evaluation across grounding, safety, copilot, teach loop, and translations."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="4 + 10"
                label="Mobile SDKs & web frameworks"
                detail="Native Swift, Android, Flutter, and React Native packages plus 10+ web runtime targets."
                fillRatio={0.9}
              />
            </div>
          </div>
        </section>

        <section className="border-b border-border py-16 md:py-24">
          <div className="container-site">
            <div className="grid gap-12 lg:grid-cols-[0.42fr_1fr] lg:gap-16">
              <div>
                <SectionEyebrow left="COMPANY TIMELINE" accent />
                <h2 className="mt-5 text-display-sm md:text-display-md">
                  How the platform evolved
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                  Every layer of {name} grew out of running real software
                  support and engineering teams in production — replacing
                  fragile point-tool glue with one durable workspace.
                </p>
              </div>
              <ol className="divide-y divide-border border-y border-border">
                {timeline.map((step) => (
                  <li
                    key={step.period}
                    className="grid gap-3 py-6 sm:grid-cols-[9rem_1fr]"
                  >
                    <span className="eyebrow-mono pt-1 text-foreground">
                      {step.period}
                    </span>
                    <div>
                      <h3 className="text-lg font-medium text-foreground">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className="container-site">
            <FrameMarked tone="signal" className="p-8 md:p-12">
              <div className="grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-center">
                <div>
                  <p className="eyebrow-mono text-foreground">
                    OPERATED BY PLAYBOOKMEDIA LLC
                  </p>
                  <h2 className="mt-3 text-display-sm">
                    Independent software built for durable trust
                  </h2>
                  <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                    PlaybookMedia LLC develops and operates {name} with a focus
                    on straightforward pricing, honest capability claims, and
                    verifiable security controls. We never claim certifications
                    we have not attained, never fabricate customer logos, and
                    publish our guardrail architecture openly in{" "}
                    <a href="/research" className="link-quiet text-foreground">
                      /research
                    </a>
                    .
                  </p>
                </div>
                <div className="border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                  <ul className="space-y-3 text-sm text-foreground/90">
                    <li className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Transparent flat pricing + zero-markup BYOK AI
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Dedicated EU instances and OAuth SSO on Enterprise
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Direct engineering contact via{" "}
                        <a
                          href={`mailto:${brand.supportEmail}`}
                          className="link-quiet text-foreground"
                        >
                          {brand.supportEmail}
                        </a>
                      </span>
                    </li>
                  </ul>
                  <div className="mt-6 flex flex-wrap gap-4 text-sm">
                    <a
                      href="/press"
                      className="link-quiet inline-flex items-center gap-1 font-medium text-foreground"
                    >
                      Press kit
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href="/security"
                      className="link-quiet inline-flex items-center gap-1 font-medium text-foreground"
                    >
                      Security controls
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </FrameMarked>
          </div>
        </section>

        <PageFaqSection title={`About ${name} FAQs`} items={faqs} />

        <EditorialCta
          eyebrow="BUILD WITH US"
          title={`See how ${name} fits your support and product team`}
          description="Explore our live demo, read the 12-part AI Support Blueprint, or start a 14-day free trial."
          primaryCta={{ href: "/pricing", label: "Start free trial" }}
          secondaryCta={{ href: "/careers", label: "Work with us" }}
        />
      </main>
      <Footer />
    </>
  );
}
