import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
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
import { tiers, trial } from "@/lib/pricing";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "AI Models & BYOK",
  description: `Multi-model routing and Bring Your Own Key (BYOK) in ${name}: fast models for triage, deep models for complex procedures, hybrid embeddings, deterministic guardrails, spend caps, and $0 unlimited uncounted AI replies on your own provider key.`,
  alternates: { canonical: "/ai-models" },
});

const modelSpecs = [
  {
    index: "[1]",
    role: "FAST MODEL ROUTING",
    title: "Low-latency triage, tags, and classification",
    description:
      "High-frequency background tasks — ticket categorization, sentiment tagging, duplicate feedback detection, language detection, and initial routing — run on fast, cost-efficient models so your queue stays instant without burning reasoning budgets.",
    details: [
      "Sub-second triage for tags, priority hints, and topic matching",
      "Keeps Autopilot signal extraction running across every conversation",
      "Prevents frontier model spend on straightforward classification work",
    ],
    surface: "Triage · Tags · Sentiment · Duplicates",
  },
  {
    index: "[2]",
    role: "DEEP MODEL ROUTING",
    title: "Complex procedures, synthesis, and MCP tool loops",
    description:
      "Multi-step customer questions, named Skills (Procedures), Remote MCP tool orchestration, and long-thread teammate summaries route automatically to deeper reasoning models capable of following strict multi-constraint instructions.",
    details: [
      "Executes multi-step Skills with scoped allowedTools and policy constraints",
      "Synthesizes multiple retrieved Help Center, Docs, and Changelog chunks",
      "Powers Copilot drafts, thread summaries, and changelog drafting",
    ],
    surface: "Customer Agent · Skills · Remote MCP · Copilot",
  },
  {
    index: "[3]",
    role: "HYBRID EMBEDDING RETRIEVAL",
    title: "Dense vectors paired with lexical full-text search",
    description:
      "Rather than relying on a single retrieval mode, every query combines vector embeddings for semantic intent with lexical matching for exact error codes, SKUs, API flags, and plan names.",
    details: [
      "Indexes Help Center, Docs, PDFs, Web Sources, Snippets, Feedback, Changelog, and Status",
      "Preserves exact matches for identifiers that pure semantic search misses",
      "Enforces public vs. team audience scope at retrieval time",
    ],
    surface: "Lexical + Vector · Audience-Scoped",
  },
  {
    index: "[4]",
    role: "DETERMINISTIC GUARDRAIL ENGINE",
    title: "Model-agnostic citation, decline, and confidence checks",
    description:
      "Safety never depends on a single vendor's fine-tune. Deterministic application code enforces the hard retrieval gate, explicit human-request short-circuit, quote_only and always_handoff decline policies, citation checks, and confidence thresholds across every model you choose.",
    details: [
      "Hard retrieval gate blocks generation when zero qualifying sources exist",
      "Post-LLM citation verification anchors claims to retrieved workspace chunks",
      "Mandatory pre-auto eval gate verifies behavior before channels go live",
    ],
    surface: "Retrieval Gate · Citation Guard · Eval Gate",
  },
  {
    index: "[5]",
    role: "WORKSPACE BYOK",
    title: "Bring your own key — $0 unlimited uncounted AI replies",
    description:
      "Plug in your own encrypted API key for OpenAI, Anthropic, OpenRouter, or any OpenAI-compatible endpoint via workspace settings or PUT /assistant/provider-keys. Replies served on your own key are unlimited, uncounted against plan quotas, and carry zero platform markup.",
    details: [
      "Supported providers: OpenAI, Anthropic, OpenRouter, and OpenAI-compatible endpoints",
      "Zero per-outcome tax and zero platform markup on your token bill",
      "Switch or rotate keys without losing Skills, Guidance rules, or eval history",
    ],
    surface: "$0 Unlimited Uncounted Replies",
  },
  {
    index: "[6]",
    role: "BUDGETS & FALLBACK",
    title: "Daily and monthly spend caps with degraded-model fallback",
    description:
      "Set explicit daily and monthly AI spend ceilings per workspace. Track cost attribution by feature, monitor projected month-end spend, and step down automatically to lighter fallback models before hitting hard budget limits.",
    details: [
      "Per-workspace daily and monthly budget thresholds with live spend projection",
      "Feature-level cost breakdown across Customer Agent, Copilot, and background tasks",
      "Automatic degraded-model fallback keeps support responsive under traffic spikes",
    ],
    surface: "Spend Caps · Attribution · Degraded Fallback",
  },
];

const privacyCommitments = [
  {
    title: "Zero training on your workspace data",
    body: `Conversations, Help Center articles, internal Snippets, and customer records in ${name} are never used to train foundation models or shared across tenants.`,
  },
  {
    title: "Direct provider contracts with BYOK",
    body: "When you configure Workspace BYOK, requests run under your own OpenAI, Anthropic, OpenRouter, or compatible endpoint agreement — inheriting your existing enterprise data-processing and zero-retention terms.",
  },
  {
    title: "PostgreSQL Row-Level Security isolation",
    body: "Every document chunk, embedding, conversation, and provider key is scoped to a single workspace and enforced at the database layer with PostgreSQL RLS.",
  },
  {
    title: "Encrypted key storage & audit trails",
    body: "Provider credentials are stored encrypted at rest, never echoed back in API responses, and changes are recorded in your workspace audit log.",
  },
];

const paidTiers = tiers.filter((tier) => tier.price);

const faqs: PageFaqItem[] = [
  {
    question: "Do I have to bring my own API key to use AI?",
    answer: `No. Every paid ${name} plan includes a monthly pool of AI replies (${paidTiers
      .map((t) => `${t.name}: ${t.aiReplies}`)
      .join(
        ", ",
      )}), with extra replies billed transparently at $10 per 1,000. BYOK is completely optional whenever you want direct model control or unlimited uncounted replies.`,
  },
  {
    question: "Which providers work with Workspace BYOK?",
    answer:
      "You can connect OpenAI, Anthropic, OpenRouter, or any OpenAI-compatible endpoint (such as self-hosted vLLM, Azure-compatible gateways, or enterprise proxies) through PUT /assistant/provider-keys.",
  },
  {
    question: "Are BYOK replies really unlimited and uncounted?",
    answer:
      "Yes. When your workspace serves AI replies through your own configured provider key, those replies are not deducted from your monthly plan allowance and incur $0 in platform AI overage fees. You pay only your model provider directly.",
  },
  {
    question: "What happens when a workspace approaches its spend cap?",
    answer:
      "Budget controls monitor daily and monthly usage in real time. As a workspace nears its configured cap, routing can fall back to lighter, lower-cost models and halt non-essential background jobs before exceeding your ceiling.",
  },
  {
    question: "Do guardrails still work if I swap models?",
    answer:
      "Yes. Because policy gates, hybrid retrieval, hard retrieval gating, citation verification, decline topics, and pre-auto eval runs execute in deterministic code outside the model, your safety guarantees remain intact across model upgrades.",
  },
  {
    question: "Can I use my own models in EU-hosted Enterprise deployments?",
    answer:
      "Yes. Enterprise workspaces can run on a dedicated EU instance and pair that isolation with EU-region model endpoints via BYOK and OpenAI-compatible base URLs.",
  },
];

export default function AiModelsPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow="MODELS & BYOK"
          title="Multi-model routing without vendor lock-in"
          highlight="without vendor lock-in"
          description={`Instead of locking support behind a single opaque model and a per-outcome tax, ${name} routes fast and deep models to the right jobs — and lets you plug in your own OpenAI, Anthropic, OpenRouter, or OpenAI-compatible key for $0 unlimited uncounted AI replies.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/ai-engine", label: "Inspect the AI Engine" }}
          badges={[
            "Fast & deep model routing",
            "$0 unlimited BYOK replies",
            "Spend caps & fallback",
            "Zero-training guarantee",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  TWO WAYS TO RUN AI
                </span>
                <span className="eyebrow-mono">SAME 7-STAGE GUARDRAILS</span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="border border-border bg-background p-4">
                  <p className="eyebrow-mono">INCLUDED POOL</p>
                  <p className="mt-2 text-lg font-medium text-foreground">
                    Zero setup
                  </p>
                  <ul className="mt-3 space-y-1.5 font-mono text-xs text-muted-foreground">
                    {paidTiers.map((tier) => (
                      <li
                        key={tier.id}
                        className="flex items-center justify-between"
                      >
                        <span>{tier.name}</span>
                        <span className="text-foreground">
                          {tier.aiReplies}/mo
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-border pt-2.5 text-xs text-muted-foreground">
                    Extra replies: $10 / 1,000
                  </p>
                </div>

                <div className="border border-foreground/30 bg-background p-4">
                  <p className="eyebrow-mono text-foreground">WORKSPACE BYOK</p>
                  <p className="mt-2 text-lg font-medium text-foreground">
                    $0 unlimited
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                    <li>OpenAI</li>
                    <li>Anthropic</li>
                    <li>OpenRouter</li>
                    <li>Any OpenAI-compatible endpoint</li>
                  </ul>
                  <p className="mt-3 border-t border-border pt-2.5 font-mono text-xs text-foreground">
                    Uncounted · 0% markup
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Every paid plan includes a {trial}. Switch between included
                replies and BYOK any time.
              </p>
            </FrameMarked>
          }
        />

        <section className="border-b border-border py-14 md:py-20">
          <div className="container-site">
            <SectionEyebrow
              left="MODEL ECONOMICS"
              right="BUILT FOR PREDICTABLE SCALE"
              accent
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricDotCard
                value="$0"
                label="Platform fee on BYOK replies"
                detail="Replies served on your own provider key are unlimited and uncounted."
                fillRatio={1}
              />
              <MetricDotCard
                value="2 tiers"
                label="Fast + deep model routing"
                detail="Keep triage instant while reserving deep models for complex procedures."
                fillRatio={0.75}
              />
              <MetricDotCard
                value="4+"
                label="Provider pathways"
                detail="OpenAI, Anthropic, OpenRouter, plus any OpenAI-compatible base URL."
                fillRatio={0.85}
              />
              <MetricDotCard
                value="100%"
                label="Guardrail parity"
                detail="Retrieval gate, citation guard, and eval gate run on every provider."
                fillRatio={1}
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="model-specs-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="TECHNICAL ARCHITECTURE"
              right="SPECIFICATION [1] – [6]"
              accent
            />
            <SectionSplitHeading
              id="model-specs-heading"
              className="mt-6"
              lead="Six layers that keep quality high"
              accent="and model costs under your control"
              description="Match each task to the right model tier, enforce safety in code, and cap spend with automatic fallback."
            />

            <div className="mt-12 divide-y divide-border border-y border-border">
              {modelSpecs.map((spec) => (
                <div
                  key={spec.index}
                  className="grid gap-6 py-8 lg:grid-cols-[0.28fr_0.44fr_0.28fr] lg:gap-10"
                >
                  <div>
                    <span className="font-mono text-sm font-medium text-foreground">
                      {spec.index}
                    </span>
                    <p className="eyebrow-mono mt-2">{spec.role}</p>
                    <p className="mt-3 inline-block border border-border bg-stone-50 px-2.5 py-1 font-mono text-[11px] text-foreground dark:bg-ink-900">
                      {spec.surface}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xl font-medium text-foreground">
                      {spec.title}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                      {spec.description}
                    </p>
                  </div>

                  <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                    {spec.details.map((detail) => (
                      <li key={detail} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 bg-foreground/55 dark:bg-signal"
                        />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="privacy-heading"
          className="border-t border-border bg-stone-50 py-16 dark:bg-ink-900 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="PRIVACY & DATA OWNERSHIP"
              right="ZERO-TRAINING GUARANTEE"
              accent
            />
            <SectionSplitHeading
              id="privacy-heading"
              className="mt-6"
              lead="Your knowledge trains your team,"
              accent="never someone else's model"
              cta={{ href: "/security", label: "Review all security controls" }}
            />

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {privacyCommitments.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-7"
                >
                  <h3 className="text-lg font-medium text-foreground">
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

        <PageFaqSection
          title="Models & BYOK FAQs"
          description={`Pricing, provider compatibility, budgets, and privacy for ${name} AI.`}
          items={faqs}
        />

        <EditorialCta
          eyebrow="PREDICTABLE AI PRICING"
          title="Flat plans included. Unlimited BYOK whenever you want."
          description={`Start with included AI replies on a ${trial}, or connect your own OpenAI, Anthropic, or OpenRouter key for $0 uncounted volume.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/pricing", label: "Compare plans" }}
        />
      </main>
      <Footer />
    </>
  );
}
