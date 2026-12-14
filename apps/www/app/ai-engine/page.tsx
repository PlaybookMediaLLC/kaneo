import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  ChapterJumper,
  type ChapterItem,
  EditorialCta,
  EditorialHero,
  FrameMarked,
  MetricDotCard,
  type PageFaqItem,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "AI Engine",
  description: `Inside the seven-stage ${name} AI Engine: zero-LLM human handoff, audience-scoped hybrid retrieval, hard retrieval gating, Remote MCP tool loops, post-LLM citation checks, mandatory pre-auto evals, and PostgreSQL RLS isolation.`,
  alternates: { canonical: "/ai-engine" },
});

type EngineStage = {
  id: string;
  number: string;
  tag: string;
  title: string;
  summary: string;
  bullets: string[];
  guaranteeLabel: string;
  guaranteeValue: string;
};

const stages: EngineStage[] = [
  {
    id: "stage-01",
    number: "01",
    tag: "DETERMINISTIC GATE",
    title: "Policy & Intent Gate",
    summary:
      "Before a single prompt token is spent, deterministic policy checks inspect the inbound message, channel mode, and workspace decline rules.",
    bullets: [
      "Explicit human-request short-circuit: asks for a person route straight to your inbox with zero LLM call.",
      "always_handoff decline topics escalate sensitive subjects (legal, refunds, security incidents) before generation.",
      "5 AI replies/hour runaway cap per customer (across conversations in the past hour) prevents repetitive bot loops.",
      "Per-channel off, draft, or auto execution keeps rollout under explicit workspace control.",
    ],
    guaranteeLabel: "Short-circuit guarantee",
    guaranteeValue: "0 LLM tokens consumed on explicit human escalation",
  },
  {
    id: "stage-02",
    number: "02",
    tag: "HYBRID RETRIEVAL",
    title: "Audience-Scoped Hybrid Retrieval",
    summary:
      "Lexical full-text search and dense vector embeddings retrieve candidate passages across every indexed workspace source under a strict visibility boundary.",
    bullets: [
      "Searches Help Center articles, Docs, uploaded PDFs, Web Sources (up to 100 URLs), Snippets, Feedback, Changelog, and Status.",
      "Enforces a hard public vs. team visibility ceiling: customer-facing agents only ever see public-approved sources.",
      "Teammate Copilot and internal Slack Q&A can additionally draw on team-only Snippets and runbooks.",
      "Returns chunk-level provenance IDs so downstream citation checks can verify every sentence.",
    ],
    guaranteeLabel: "Visibility boundary",
    guaranteeValue: "Hard public vs. team ceiling enforced before prompting",
  },
  {
    id: "stage-03",
    number: "03",
    tag: "HARD GATE",
    title: "Hard Retrieval Gate",
    summary:
      "If hybrid retrieval finds zero qualifying sources above the relevance floor, generation is blocked outright instead of letting a model guess.",
    bullets: [
      "Eliminates out-of-domain speculation when documentation has not been written yet.",
      "Transitions the conversation cleanly to a teammate with full context intact.",
      "Flags the unanswered topic for the Teach loop so your knowledge base grows from real demand.",
      "Operates deterministically in code before model invocation, independent of provider choice.",
    ],
    guaranteeLabel: "Zero-evidence behavior",
    guaranteeValue: "Block generation and hand off cleanly — never improvise",
  },
  {
    id: "stage-04",
    number: "04",
    tag: "GENERATION + MCP",
    title: "Grounded Generation + Remote MCP Tool Loop",
    summary:
      "Approved context, workspace guidance, matched procedures, and governed tools assemble into a bounded reasoning loop backed by role-based models.",
    bullets: [
      "Routes lightweight classification to fast models and multi-step procedures to deep reasoning models.",
      "Executes up to 100 named Skills (Procedures) with explicit whenToUse triggers and scoped allowedTools.",
      "Applies up to 100 workspace Guidance rules covering tone, reply length, escalation language, and terminology.",
      "Connects up to 100 Remote MCP servers per workspace with per-tool lookup, ask, auto_write, or disabled policies and single-use approval tokens for write actions.",
    ],
    guaranteeLabel: "Action governance",
    guaranteeValue:
      "Per-tool lookup / ask / auto_write policies + approval tokens",
  },
  {
    id: "stage-05",
    number: "05",
    tag: "POST-LLM GUARD",
    title: "Post-LLM Citation & Confidence Guard",
    summary:
      "Every generated reply passes through a deterministic post-LLM verification layer before it can reach a customer.",
    bullets: [
      "Verifies that citations map back to retrieved workspace sources rather than fabricated URLs or titles.",
      "Enforces quote_only decline topics so policy-sensitive answers must stay strictly anchored to verbatim workspace copy.",
      "Evaluates the reply against your configurable confidence threshold (0.50–0.99).",
      "When checks fail or confidence dips below threshold, the draft is held and escalated with a private summary note for the teammate.",
    ],
    guaranteeLabel: "Fallback on low confidence",
    guaranteeValue: "Hold reply + attach structured private handoff summary",
  },
  {
    id: "stage-06",
    number: "06",
    tag: "CONTINUOUS QUALITY",
    title: "Always-On Teach Loop & Mandatory Pre-Auto Eval Gate",
    summary:
      "Production conversations continuously surface knowledge gaps while a mandatory deterministic evaluation gate protects every channel before auto-reply goes live.",
    bullets: [
      "Mandatory Pre-Auto Eval Gate: channels cannot toggle to auto mode until a deterministic guardrail eval run passes (POST /assistant/eval-runs).",
      "14 live evaluation suites plus deterministic replay verify grounding, citations, escalation, decline topics, tags, sentiment, duplicates, and summaries.",
      "Always-On Teach Loop extracts unanswered questions from closed threads into a 3-question guided review queue.",
      "One-click publishing turns approved answers into reusable Snippets or Help Center articles immediately indexed for future conversations.",
    ],
    guaranteeLabel: "Release protection",
    guaranteeValue:
      "Mandatory passing eval run before enabling channel auto mode",
  },
  {
    id: "stage-07",
    number: "07",
    tag: "TRUST & BUDGETS",
    title: "Trust, PostgreSQL RLS, BYOK & Budgets",
    summary:
      "Tenant isolation, model key ownership, and spend governance are enforced at the database and API layers — never left to prompt instructions.",
    bullets: [
      "PostgreSQL Row-Level Security (RLS) isolates every workspace query across conversations, documents, embeddings, and tool logs.",
      "Bring your own encrypted OpenAI, Anthropic, OpenRouter, or OpenAI-compatible key (BYOK) for $0 unlimited uncounted AI replies.",
      "Daily and monthly spend caps track per-feature usage, project month-end spend, and trigger automatic degraded-model fallback before budgets are exceeded.",
      "Zero training on workspace data, immutable audit logs, and GDPR subject export, erasure, and retention controls.",
    ],
    guaranteeLabel: "Tenant isolation",
    guaranteeValue:
      "PostgreSQL RLS + BYOK zero-training + daily/monthly spend caps",
  },
];

const chapters: ChapterItem[] = stages.map((stage) => ({
  id: stage.id,
  number: stage.number,
  label: stage.title,
}));

const metrics = [
  {
    value: "0",
    label: "LLM calls on explicit human handoff",
    detail:
      "Requests to speak with a human short-circuit at Stage 01 before any model call.",
    fillRatio: 0.1,
  },
  {
    value: "8",
    label: "Indexed knowledge surfaces",
    detail:
      "Help Center, Docs, PDFs, Web Sources, Snippets, Feedback, Changelog, and Status.",
    fillRatio: 0.8,
  },
  {
    value: "0.50–0.99",
    label: "Configurable confidence guard",
    detail:
      "Tune per-workspace certainty thresholds; low-confidence outputs escalate with a private note.",
    fillRatio: 0.9,
  },
  {
    value: "14 suites",
    label: "Live evals + replay gate",
    detail:
      "Grounding, citations, decline topics, and escalation verified before auto mode unlocks.",
    fillRatio: 0.85,
  },
];

const faqs: PageFaqItem[] = [
  {
    question: "How does the engine stop hallucinations when docs are missing?",
    answer:
      "Stage 03 enforces a hard retrieval gate in deterministic code. If hybrid lexical and vector retrieval returns zero qualifying chunks for the caller's visibility scope, the engine skips generation completely and hands the conversation to a teammate with context.",
  },
  {
    question: "What is the difference between always_handoff and quote_only?",
    answer:
      "always_handoff topics short-circuit at Stage 01 with zero LLM call and route directly to a teammate. quote_only topics allow grounded replies only when Stage 05 verifies verbatim backing from approved workspace sources — otherwise the engine escalates.",
  },
  {
    question: "Can the AI Customer Agent ever read internal team notes?",
    answer:
      "No. Stage 02 enforces a hard public vs. team visibility ceiling during retrieval. Customer-facing channels only query public-approved sources, while internal Copilot and Slack Q&A can access team-only Snippets.",
  },
  {
    question: "How are Remote MCP write actions protected?",
    answer:
      "Every connected MCP tool carries an explicit policy: lookup, ask, auto_write, or disabled. Tools set to ask pause execution and emit a single-use approval token with a diff preview so a teammate approves or denies the action before it runs.",
  },
  {
    question: "Why is an eval run required before turning on auto mode?",
    answer:
      "Auto-replying directly to customers should never rely on hope. Requiring a passing deterministic guardrail eval run (POST /assistant/eval-runs) verifies that decline rules, citations, and handoff triggers behave as configured before a channel switches from draft to auto.",
  },
  {
    question: "Does bringing my own model key change the guardrail pipeline?",
    answer:
      "No. All seven stages — policy gates, hybrid retrieval, hard retrieval gating, citation verification, confidence checks, eval gates, and PostgreSQL RLS — run identically whether you use included plan replies or your own BYOK provider key.",
  },
];

export default function AiEnginePage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="AI ENGINE ARCHITECTURE"
          title="A seven-stage pipeline built for grounded answers"
          highlight="grounded answers"
          description={`Every ${name} AI reply runs through deterministic policy gates, audience-scoped hybrid retrieval, post-LLM citation verification, and a mandatory pre-auto eval gate — engineered so models only answer what your workspace can prove.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/ai-models", label: "Explore models & BYOK" }}
          badges={[
            "Zero-LLM human handoff",
            "Hard retrieval gate",
            "quote_only citation guard",
            "PostgreSQL RLS isolated",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  EXECUTION PIPELINE
                </span>
                <span className="eyebrow-mono">7 STAGES · DETERMINISTIC</span>
              </div>
              <ol className="mt-4 space-y-2.5">
                {stages.map((stage) => (
                  <li key={stage.id}>
                    <a
                      href={`#${stage.id}`}
                      className="flex items-center justify-between gap-3 border border-border bg-background px-3.5 py-2.5 transition-colors hover:bg-stone-50 dark:hover:bg-ink-850"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs text-muted-foreground">
                          {stage.number}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {stage.title}
                        </span>
                      </span>
                      <span className="eyebrow-mono shrink-0">{stage.tag}</span>
                    </a>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>Fail-safe exit at stages 01, 03, and 05</span>
                <span className="font-mono text-foreground">
                  → Human handoff
                </span>
              </div>
            </FrameMarked>
          }
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="VERIFIABLE GUARANTEES"
              right={`${name.toUpperCase()} AI ENGINE`}
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {metrics.map((metric) => (
                <MetricDotCard key={metric.label} {...metric} />
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="pipeline-heading" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="REQUEST LIFECYCLE"
              right="STAGES 01 → 07"
              accent
            />
            <SectionSplitHeading
              id="pipeline-heading"
              className="mt-6"
              lead="Deterministic gates around"
              accent="every probabilistic model call"
              description="Language models write natural responses, not security policies. Our engine separates what code must guarantee from what models should generate."
            />

            <div className="mt-14 grid gap-12 lg:grid-cols-[0.42fr_0.58fr] lg:items-start">
              {/* Sticky visual pipeline map */}
              <aside
                aria-label="Pipeline stage map"
                className="lg:sticky lg:top-24"
              >
                <FrameMarked tone="surface" className="p-6">
                  <p className="eyebrow-mono text-foreground">
                    STAGE-BY-STAGE ARCHITECTURE
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Jump to any stage in the pipeline. Stages 01, 03, and 05 can
                    short-circuit directly to a teammate without risking an
                    unverified reply.
                  </p>

                  <div className="mt-6 space-y-2">
                    {stages.map((stage, index) => (
                      <div key={stage.id}>
                        <a
                          href={`#${stage.id}`}
                          className="group flex items-start gap-3 border border-border bg-background p-3 transition-colors hover:border-foreground/40"
                        >
                          <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center border border-border bg-stone-50 font-mono text-[11px] font-medium text-foreground dark:bg-ink-900">
                            {stage.number}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground group-hover:underline">
                              {stage.title}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                              {stage.tag}
                            </p>
                          </div>
                        </a>
                        {index < stages.length - 1 && (
                          <div
                            aria-hidden="true"
                            className="ml-6 h-3 w-px bg-border"
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span>Want model routing & BYOK details?</span>
                      <a
                        href="/ai-models"
                        className="link-quiet font-medium text-foreground"
                      >
                        AI Models →
                      </a>
                    </div>
                  </div>
                </FrameMarked>
              </aside>

              {/* Right vertical stages */}
              <div className="space-y-8">
                {stages.map((stage) => (
                  <article
                    key={stage.id}
                    id={stage.id}
                    className="scroll-mt-28 border border-border bg-background p-6 md:p-8"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <span className="eyebrow-mono inline-flex items-center gap-2 text-foreground">
                        <span
                          aria-hidden="true"
                          className="inline-block size-1.5 bg-signal"
                        />
                        STAGE {stage.number}
                      </span>
                      <span className="eyebrow-mono">{stage.tag}</span>
                    </div>

                    <h3 className="mt-5 text-display-sm text-foreground">
                      {stage.title}
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                      {stage.summary}
                    </p>

                    <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                      {stage.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 bg-foreground/60 dark:bg-signal"
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 border-t border-border bg-stone-50 px-4 py-3 dark:bg-ink-900">
                      <p className="eyebrow-mono">{stage.guaranteeLabel}</p>
                      <p className="mt-1 font-mono text-xs text-foreground">
                        {stage.guaranteeValue}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-stone-50 py-14 dark:bg-ink-900 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="RELATED ARCHITECTURE"
              right="KEEP EXPLORING"
            />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  eyebrow: "MODELS & BYOK",
                  title: "Multi-model routing and $0 BYOK replies",
                  body: "Pair fast triage models with deep reasoning models, or plug in your own OpenAI, Anthropic, or OpenRouter key.",
                  href: "/ai-models",
                },
                {
                  eyebrow: "API & MCP",
                  title: "960+ OpenAPI endpoints & Remote MCP",
                  body: "Connect external tools to the agent loop or drive workspace configuration from your coding agent.",
                  href: "/api-platform",
                },
                {
                  eyebrow: "TRUST & ISOLATION",
                  title: "PostgreSQL RLS, SSO & audit controls",
                  body: "Inspect the workspace isolation, privacy tooling, and abuse protections underneath every conversation.",
                  href: "/security",
                },
              ].map((card) => (
                <a
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col justify-between border border-border bg-background p-6 transition-colors hover:border-foreground/40"
                >
                  <div>
                    <p className="eyebrow-mono">{card.eyebrow}</p>
                    <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {card.body}
                    </p>
                  </div>
                  <span className="mt-5 font-mono text-xs text-foreground">
                    Read more →
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="AI Engine FAQs"
          description={`How ${name} enforces deterministic guardrails around every AI response.`}
          items={faqs}
        />

        <EditorialCta
          eyebrow="TRY IT ON YOUR OWN DOCS"
          title={`Start in draft mode, pass evals, and ship grounded AI`}
          description={`Connect your knowledge sources in minutes, test replies safely before customers see them, and turn on auto mode only when your team is ready.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/demo", label: "View demo" }}
        />

        <ChapterJumper chapters={chapters} />
      </main>
      <Footer />
    </>
  );
}
