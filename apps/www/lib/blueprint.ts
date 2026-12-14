import { brand } from "@kaneo/branding";

const name = brand.name;

export type BlueprintBlock = {
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  callout?: { label: string; body: string };
};

export type BlueprintSection = {
  chapterSlug: BlueprintChapterSlug;
  slug: string;
  number: string;
  title: string;
  badge: string;
  readingMinutes: number;
  summary: string;
  objective: string;
  blocks: BlueprintBlock[];
  keyTakeaways: string[];
};

export type BlueprintChapterSlug = "introducing" | "launching" | "scaling";

export type BlueprintChapter = {
  slug: BlueprintChapterSlug;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  sections: BlueprintSection[];
};

export const blueprintChapters: BlueprintChapter[] = [
  {
    slug: "introducing",
    number: "01",
    title: "Introducing AI-First Support",
    subtitle: "Aligning support operations, product teams, and grounded AI",
    description:
      "Establish why unified support outperforms fragmented point tools, verify operational readiness, define clear boundaries between humans and AI, and choose metrics that reflect real customer resolution.",
    sections: [
      {
        chapterSlug: "introducing",
        slug: "why-unified-support",
        number: "1.1",
        title:
          "Why unified support and product feedback outperform point tools",
        badge: "Strategy",
        readingMinutes: 6,
        summary:
          "How separating support queues from feedback boards, roadmaps, and engineering delivery creates blind spots — and what changes when they share one data model.",
        objective:
          "Build the internal case for consolidating shared inbox, grounded AI, help center, feedback boards, and release announcements into one workspace.",
        blocks: [
          {
            heading: "The hidden tax of disconnected customer tools",
            paragraphs: [
              `Most software companies assemble customer operations in pieces: one vendor for chat and email, a second for feature voting, a third for status incidents, and a fourth for engineering tracking. Each handoff between tools strips away customer identity, conversation nuance, and account urgency.`,
              `When a bug gets copied manually into an issue tracker, the link back to the 14 customers who reported it breaks. Support teammates answer the same workaround repeatedly, product managers prioritize from loud anecdotes instead of aggregated demand, and customers never hear back when the fix ships.`,
            ],
            callout: {
              label: "ARCHITECTURE PRINCIPLE",
              body: `Support is not a cost center isolated from product engineering — it is the highest-signal input stream into what your team should build next.`,
            },
          },
          {
            heading: "What changes in a single-workspace model",
            paragraphs: [
              `In ${name}, conversations, knowledge articles, feedback posts, roadmap states, project tasks, and changelog releases share one workspace schema. A support reply can attach a customer's vote to an existing request in two clicks, and a published changelog entry notifies every linked requester automatically.`,
              `The same unified foundation makes AI dramatically more reliable: the agent retrieves from live help center articles, changelog notes, and status updates rather than stale copies synced once a week.`,
            ],
            checklist: [
              "Audit every tool currently holding customer conversations, docs, votes, and status updates",
              "Measure how long it takes a bug reported in chat to become a linked engineering task",
              "Track how many customers receive a follow-up when their requested fix ships today",
            ],
          },
        ],
        keyTakeaways: [
          "Fragmented stacks leak requester context at every tool boundary.",
          "Unifying inbox, AI, help center, feedback, and changelog turns support volume into structured product signal.",
          "Grounded AI performs better when documentation, status, and release history live in the same workspace.",
        ],
      },
      {
        chapterSlug: "introducing",
        slug: "ai-readiness-checklist",
        number: "1.2",
        title: "The AI support readiness checklist",
        badge: "Readiness",
        readingMinutes: 5,
        summary:
          "Before turning on autonomous replies, inspect four prerequisites: documentation hygiene, audience boundaries, escalation routing, and eval test cases.",
        objective:
          "Evaluate whether your workspace knowledge, permissions, and ticket taxonomy are ready for safe AI rollout.",
        blocks: [
          {
            heading: "Start with answerability, not prompt engineering",
            paragraphs: [
              `AI support rarely fails because of a cleverness gap in the underlying language model. It fails because the knowledge base is outdated, contradicts itself across old blog posts and help articles, or mixes internal runbooks with customer-facing docs.`,
              `Before activating draft or auto mode, identify your top 25 recurring ticket themes from the last 30 days. Every high-frequency theme should map to either an authoritative public article or an explicit handoff rule.`,
            ],
            checklist: [
              "Flag or archive stale help center articles so outdated instructions cannot be retrieved",
              "Separate public customer documentation from internal team-only snippets",
              "List sensitive categories (billing disputes, contract redlines, security questionnaires) for decline policies",
              "Confirm every escalated thread has a clear human queue owner and SLA target",
            ],
          },
          {
            heading: "Verify your channel surface and identity layer",
            paragraphs: [
              `Decide which channel goes first. Most teams start with the embedded web messenger widget in draft mode because logged-in users carry verified HS256 JWT identity and high-intent product questions.`,
              `Two-way email mailboxes and GitHub issues follow once your knowledge gaps stabilize and teammates trust draft quality.`,
            ],
            callout: {
              label: "ROLLOUT RULE",
              body: `Never launch AI directly in auto mode on day one. Progress each channel deliberately through off → draft → evaluated auto.`,
            },
          },
        ],
        keyTakeaways: [
          "Stale documentation causes more AI errors than model capability limits.",
          "Strict public vs. team audience boundaries must exist before retrieval runs.",
          "Start with one high-signal channel in draft mode before expanding.",
        ],
      },
      {
        chapterSlug: "introducing",
        slug: "human-and-ai-roles",
        number: "1.3",
        title: "Designing human and AI roles across the support queue",
        badge: "Team Design",
        readingMinutes: 6,
        summary:
          "Define what the AI customer agent owns, where the teammate copilot accelerates specialists, and which moments must always go directly to a person.",
        objective:
          "Establish clear operational ownership so AI handles repeatable lookups while humans focus on nuanced judgment, empathy, and product engineering.",
        blocks: [
          {
            heading: "Three distinct operational tiers",
            paragraphs: [
              `High-performing support organizations split work into three clear lanes rather than treating AI as an all-or-nothing replacement. Tier 0 belongs to grounded AI self-service and cited answers. Tier 1 combines the teammate Copilot with human review for multi-step troubleshooting and approved tool actions. Tier 2 belongs exclusively to specialists handling policy exceptions, incident response, and complex bug reproduction.`,
              `When every teammate knows which lane handles which issue, escalations feel intentional rather than like automation failures.`,
            ],
          },
          {
            heading: "Explicit human requests always win immediately",
            paragraphs: [
              `Nothing erodes customer trust faster than trapping an angry buyer in an infinite bot loop. ${name} short-circuits explicit requests for a human before calling an LLM, preserving the full conversation and leaving a concise internal summary note for the teammate who picks it up.`,
              `Similarly, runaway reply caps (such as limiting automated consecutive turns per hour) guarantee that complex back-and-forth threads transition smoothly to a person.`,
            ],
            checklist: [
              "Publish internal escalation criteria for frustrated or VIP accounts",
              "Enable teammate Copilot summaries so human handoffs take seconds to read",
              "Use private internal notes for engineering triage without exposing internal context",
            ],
          },
        ],
        keyTakeaways: [
          "Treat Customer Agent and Teammate Copilot as complementary layers, not competing systems.",
          "Short-circuit explicit human requests immediately with zero LLM friction.",
          "Give escalated teammates structured private summaries and cited sources so customers never repeat themselves.",
        ],
      },
      {
        chapterSlug: "introducing",
        slug: "measuring-real-outcomes",
        number: "1.4",
        title:
          "Measuring real resolution outcomes instead of vanity deflection",
        badge: "Analytics",
        readingMinutes: 5,
        summary:
          "Why raw deflection percentages mislead leaders, and the four-metric scorecard that proves both customer satisfaction and cost efficiency.",
        objective:
          "Replace vanity bot metrics with verifiable operational KPIs spanning resolution quality, reopen rates, knowledge coverage, and unit economics.",
        blocks: [
          {
            heading: "Why naive deflection hides customer churn",
            paragraphs: [
              `A chatbot that gives a vague answer and causes the customer to close the browser tab in frustration looks like a 100% deflection on a shallow dashboard. Two days later, that same customer submits an angry email or cancels their subscription.`,
              `Real resolution requires checking whether the customer reopened the thread, contacted another channel within 72 hours, or accepted a cited solution without escalation.`,
            ],
          },
          {
            heading: "The four-metric AI support scorecard",
            paragraphs: [
              `Track four balanced indicators together: (1) Verified Resolution Rate (grounded replies that stay closed with positive or neutral sentiment), (2) Escalation Precision (handoffs triggered cleanly by missing docs or restricted topics rather than hallucinated guesses), (3) Knowledge Gap Velocity (how quickly unanswered questions turn into published snippets or articles via the Teach loop), and (4) Effective Cost per Resolved Conversation (platform + model spend across managed or BYOK keys).`,
            ],
            checklist: [
              "Review handoff reason breakdowns weekly (no source, low confidence, restricted topic, human requested)",
              "Audit Help Center zero-result search queries alongside AI handoffs",
              "Compare reopen rates between AI-resolved and human-resolved threads",
            ],
          },
        ],
        keyTakeaways: [
          "Deflection without reopen tracking rewards bad customer experiences.",
          "Handoff reason telemetry reveals exactly which docs or procedures to author next.",
          "Pairing resolution quality with unit cost shows true ROI across managed and BYOK setups.",
        ],
      },
    ],
  },
  {
    slug: "launching",
    number: "02",
    title: "Launching Safely with Evals & Guardrails",
    subtitle:
      "Knowledge hygiene, procedures, deterministic evals, and safe tool actions",
    description:
      "Move from prototype to production with confidence: build an audience-safe knowledge base, author constrained procedures, clear mandatory pre-auto eval gates, and govern MCP write tools with approval tokens.",
    sections: [
      {
        chapterSlug: "launching",
        slug: "knowledge-foundations",
        number: "2.1",
        title: "Building audience-safe knowledge foundations",
        badge: "Knowledge",
        readingMinutes: 7,
        summary:
          "Structure Help Center articles, PDFs, web sources, and reusable snippets so hybrid retrieval finds the exact fact while enforcing hard public vs. team ceilings.",
        objective:
          "Design a clean knowledge taxonomy that maximizes retrieval accuracy and prevents private internal guidance from leaking to public visitors.",
        blocks: [
          {
            heading: "Four complementary source types",
            paragraphs: [
              `A healthy workspace combines four layers of grounding: structured Help Center articles for canonical guides, uploaded PDFs and specification docs for technical reference, synced Web Sources (up to 100 URLs) for living docs or pricing pages, and concise Snippets for fast-changing operational facts.`,
              `Hybrid lexical and vector retrieval matches both exact error codes (where pure embeddings struggle) and paraphrased natural-language questions (where keyword search misses).`,
            ],
          },
          {
            heading: "Enforcing audience ceilings at the database layer",
            paragraphs: [
              `Never rely on prompt instructions like "don't mention internal notes." ${name} enforces audience ceilings directly in retrieval queries: widget visitors can only retrieve published articles in public, unsegmented categories and public snippets, while stale-flagged articles are automatically excluded from grounding.`,
              `Teammates using Copilot see both public content and internal team-only snippets, keeping internal escalation runbooks safe from external exposure.`,
            ],
            checklist: [
              "Keep one clear fact or workflow per Help Center article with descriptive headings",
              "Flag outdated articles immediately so they exit AI retrieval automatically",
              "Store internal escalation checklists strictly as team-only snippets",
              "Review weekly Teach loop suggestions to convert repeated answers into durable snippets",
            ],
          },
        ],
        keyTakeaways: [
          "Combine lexical and vector retrieval so exact error codes and paraphrases both retrieve cleanly.",
          "Enforce public vs. team boundaries in database queries, never in prompt wording alone.",
          "Exclude stale-flagged articles automatically to keep grounding trustworthy.",
        ],
      },
      {
        chapterSlug: "launching",
        slug: "procedures-and-guardrails",
        number: "2.2",
        title: "Authoring procedures, guidance rules, and decline policies",
        badge: "Guardrails",
        readingMinutes: 7,
        summary:
          "Combine natural-language skills, workspace guidance rules, and deterministic decline policies (`quote_only` vs. `always_handoff`) to control every high-stakes topic.",
        objective:
          "Encode your company's exact operational policies so the AI agent follows repeatable steps and never paraphrases pricing, refunds, or contract terms.",
        blocks: [
          {
            heading:
              "Procedures (Skills) turn tribal knowledge into scoped workflows",
            paragraphs: [
              `A skill pairs a crisp natural-language trigger (when to use it), step-by-step instructions, and an explicit list of allowed tools. Instead of stuffing 20 pages of policy into one giant system prompt, each skill activates only when relevant and declares exactly which tools it may invoke.`,
              `Separate skills for billing questions, workspace access issues, bug triage, and onboarding keep behavior modular, auditable, and easy to iterate.`,
            ],
          },
          {
            heading: "Quote-only vs. always-handoff decline topics",
            paragraphs: [
              `High-risk domains — pricing quotes, refund disputes, compliance attestations, and legal contract redlines — demand deterministic protection. With a quote-only policy, the post-LLM guard verifies that the model returned a verbatim excerpt actually present inside a cited source; if the model paraphrases or extrapolates, the guard blocks the reply and hands off to a human.`,
              `With an always-handoff policy, matching messages bypass AI replies altogether and escalate immediately. When both policies match a single message, always-handoff takes precedence.`,
            ],
            callout: {
              label: "BUILT-IN DEFAULTS",
              body: `Every workspace ships pre-seeded with four default decline topics: pricing, refunds, security/privacy policies, and legal contract terms.`,
            },
          },
        ],
        keyTakeaways: [
          "Keep skills focused: clear trigger, concise steps, minimal allowed tool list.",
          "Use quote-only policies when verbatim documentation exists; use always-handoff when human judgment is mandatory.",
          "Deterministic post-LLM guards catch policy violations even when a model attempts to improvise.",
        ],
      },
      {
        chapterSlug: "launching",
        slug: "eval-driven-rollout",
        number: "2.3",
        title:
          "Eval-driven rollout: draft mode, replay gates, and safe promotion",
        badge: "Testing",
        readingMinutes: 6,
        summary:
          "How to validate AI behavior on real workspace rules using isolated draft queues and mandatory pre-auto guardrail eval runs before enabling autonomous replies.",
        objective:
          "Establish a repeatable release discipline for AI support changes so every knowledge edit, skill update, or model change is tested before customers see it.",
        blocks: [
          {
            heading: "Run every channel in draft mode first",
            paragraphs: [
              `Draft mode runs the complete retrieval, skill, and citation pipeline on live customer messages, but stores candidate replies in an isolated draft review queue instead of sending them externally. Teammates inspect drafts alongside the cited sources, approve with one click, or edit before sending.`,
              `Two weeks of draft review surface nearly every missing article, ambiguous procedure, and edge-case phrasing without risking a single poor customer reply.`,
            ],
          },
          {
            heading: "The mandatory pre-auto guardrail eval gate",
            paragraphs: [
              `Before any channel can switch from draft to auto mode in ${name}, the workspace must execute and pass a deterministic guardrail evaluation run against its current configuration. The eval checks hard retrieval gating, citation requirements, confidence thresholds, decline-topic enforcement, and explicit human-request short-circuiting.`,
              `Whenever you update major skills or switch models on a BYOK key, re-run your evaluation suite before promoting changes.`,
            ],
            checklist: [
              "Run at least 50 real conversations through isolated draft mode per channel",
              "Verify zero missing-citation or unauthorized-paraphrase failures in eval runs",
              "Configure confidence thresholds (typically 0.75–0.85) to balance automation and safety",
              "Document rollback steps: any channel can drop back to draft or off immediately",
            ],
          },
        ],
        keyTakeaways: [
          "Isolated draft mode lets teammates inspect real AI answers with zero customer exposure.",
          "A mandatory pre-auto eval gate turns AI launch safety into a verifiable engineering check.",
          "Treat skills, decline topics, and model choices like code: test before promoting.",
        ],
      },
      {
        chapterSlug: "launching",
        slug: "mcp-and-action-approvals",
        number: "2.4",
        title: "Remote MCP connectors and single-use action approval tokens",
        badge: "MCP & Actions",
        readingMinutes: 7,
        summary:
          "Connect external billing, CRM, and internal diagnostic systems via remote MCP servers while locking every state-changing write action behind human approval.",
        objective:
          "Give your AI agent live account context without granting unchecked write access to production customer systems.",
        blocks: [
          {
            heading: "Start with read-only lookups over Remote MCP",
            paragraphs: [
              `Most support escalations happen because the agent knows your documentation but cannot see the customer's live account state. Connecting a remote MCP server with read-only lookup tools — subscription status, invoice history, webhook delivery logs, or shipment tracking — lets the agent answer account-specific questions accurately.`,
              `Per-tool policies classify every connector capability into four modes: lookup (safe read), ask (propose and wait for human approval), auto_write (explicitly opted-in low-risk mutation), or disabled.`,
            ],
          },
          {
            heading: "How pending action approvals prevent runaway writes",
            paragraphs: [
              `When a tool is configured with the ask policy, the assistant never executes the mutation directly. Instead, it writes a pending action record containing the proposed arguments, a human-readable summary, a structured preview diff, an expiration timestamp, and a hashed single-use approval token.`,
              `Only an authenticated teammate with update permissions can approve the proposal. Row-level locking ensures an expired, rejected, or already-decided proposal returns a conflict and can never execute twice.`,
            ],
            checklist: [
              "Classify every remote MCP tool explicitly before enabling the connector",
              "Keep refunds, plan cancellations, and permission changes strictly on ask policy",
              "Set short expiration windows on pending write proposals",
              "Audit executed actions and denial rates weekly in tool telemetry",
            ],
          },
        ],
        keyTakeaways: [
          "Read-only MCP lookups unlock high-value account answers with minimal blast radius.",
          "Single-use approval tokens and preview diffs keep humans firmly in control of production writes.",
          "Row-locked state transitions prevent duplicate or expired action execution.",
        ],
      },
    ],
  },
  {
    slug: "scaling",
    number: "03",
    title: "Scaling the Feedback Loop & Economics",
    subtitle:
      "Closing the loop, multi-brand portals, BYOK economics, and enterprise governance",
    description:
      "Turn support into a durable product advantage at scale: connect tickets to verified releases, manage multiple brands cleanly, eliminate per-outcome AI cost traps with BYOK, and enforce enterprise security controls.",
    sections: [
      {
        chapterSlug: "scaling",
        slug: "closing-the-feedback-loop",
        number: "3.1",
        title: "Closing the support-to-product feedback loop automatically",
        badge: "Feedback Loop",
        readingMinutes: 6,
        summary:
          "Connect incoming support conversations to deduplicated feedback posts, public roadmaps, engineering tasks, and automated release notifications.",
        objective:
          "Ensure every customer who reports a bug or requests a capability influences prioritization and receives a personal notification when it ships.",
        blocks: [
          {
            heading: "Capture demand where customers actually speak",
            paragraphs: [
              `Only a fraction of customers ever visit a standalone feedback forum. Most express product needs inside support chats, emails, and GitHub issues while trying to finish a job.`,
              `Autopilot scans resolved conversations for implicit feature requests and bug patterns, matches them against existing feedback posts via embeddings to prevent duplicates, and lets teammates attach the customer's vote in one action.`,
            ],
          },
          {
            heading: "Turn shipped engineering work into customer retention",
            paragraphs: [
              `Link feedback posts directly to engineering tasks on project boards (or external GitHub, Linear, and Jira issues). When engineering ships the fix and publishes a changelog release linking those posts, ${name} notifies every customer who voted or asked in support.`,
              `Closing the loop turns former support escalations into your highest-converting expansion and retention touchpoints.`,
            ],
            checklist: [
              "Review Autopilot signal suggestions during weekly product triage",
              "Merge duplicate feedback posts to preserve accurate vote and customer counts",
              "Publish a public roadmap reflecting committed stages without leaking internal tasks",
              "Require every changelog release to link its resolved feedback posts before publishing",
            ],
          },
        ],
        keyTakeaways: [
          "Support conversations contain richer demand signal than standalone voting boards alone.",
          "Embedding-backed duplicate merging keeps prioritization grounded in unique customer counts.",
          "Automated requester notifications close the loop without manual spreadsheet outreach.",
        ],
      },
      {
        chapterSlug: "scaling",
        slug: "multi-brand-operations",
        number: "3.2",
        title: "Operating multi-brand portals and distributed teams",
        badge: "Multi-Brand",
        readingMinutes: 5,
        summary:
          "Manage multiple product lines, custom domains, DKIM sending identities, and localized help centers without fracturing your support team.",
        objective:
          "Scale from one product to a portfolio of brands while keeping knowledge, domains, and SLAs cleanly separated.",
        blocks: [
          {
            heading: "Brand boundaries vs. workspace boundaries",
            paragraphs: [
              `Choosing the right boundary early saves painful migrations later. When one company operates multiple sibling products staffed by overlapping support engineers, multi-brand support inside a single workspace keeps routing, macros, and reporting unified while presenting distinct custom domains and help centers to customers.`,
              `When an agency serves independent legal clients with strict data-segregation agreements, separate workspaces backed by PostgreSQL Row-Level Security guarantee database-enforced isolation.`,
            ],
          },
          {
            heading: "Localization and protected technical terms",
            paragraphs: [
              `Global portals require consistent terminology across languages. ${name} supports 13 widget locales (including RTL Arabic) and preserves protected product names, API flags, and Markdown links during AI-assisted article and message translation.`,
            ],
            checklist: [
              "Verify custom portal hostnames and DKIM sending domains per brand",
              "Configure brand-specific widget appearance and default locale",
              "Register protected brand and technical terms before running bulk translations",
            ],
          },
        ],
        keyTakeaways: [
          "Use multi-brand for sister products; use isolated workspaces for independent legal clients.",
          "Custom domains and DKIM sending identities preserve brand trust at every touchpoint.",
          "Protected terms prevent technical names and API identifiers from mangling during translation.",
        ],
      },
      {
        chapterSlug: "scaling",
        slug: "byok-and-ai-economics",
        number: "3.3",
        title: "BYOK, model routing, and predictable AI support economics",
        badge: "Economics",
        readingMinutes: 6,
        summary:
          "Compare flat platform pricing plus unlimited BYOK against $0.99-per-outcome vendor fees, and configure spend caps with fast/deep model routing.",
        objective:
          "Design an AI cost architecture that scales linearly with token usage instead of penalizing your team as automation succeeds.",
        blocks: [
          {
            heading: "Why per-outcome pricing breaks at scale",
            paragraphs: [
              `Charging $0.99 per AI resolution alongside $19–$99 per human seat creates a perverse incentive: the better your documentation and AI agent perform, the faster your monthly software invoice spikes. A growing SaaS team resolving 15,000 conversations per month pays nearly $15,000/month in resolution fees alone — before counting seats or copilot add-ons.`,
              `${name} pairs flat tiers ($10 Starter, $40 Growth, $120 Business — with unlimited teammates starting on Growth) with generous included AI reply pools ($10 per 1,000 extra) and zero-markup BYOK.`,
            ],
          },
          {
            heading: "Fast/deep model routing and budget guardrails",
            paragraphs: [
              `Not every task needs a frontier reasoning model. Routing lightweight classification, tagging, and sentiment analysis to fast models while reserving deep models for complex multi-step procedures and tool loops cuts inference cost dramatically without sacrificing resolution quality.`,
              `On top of BYOK, workspace daily and monthly spend caps — paired with automatic degraded-model fallback — protect against traffic spikes or accidental loops.`,
            ],
            checklist: [
              "Benchmark total annual cost across seats, AI resolutions, and copilot add-ons",
              "Connect an encrypted OpenAI, Anthropic, or OpenRouter key once volume exceeds included tiers",
              "Configure daily and monthly AI budget limits with alerting thresholds",
            ],
          },
        ],
        keyTakeaways: [
          "Per-outcome AI fees tax your team for improving documentation and self-service.",
          "Unlimited teammates on Growth+ let engineers and PMs join support without seat sprawl.",
          "BYOK plus fast/deep routing and spend caps keep inference costs predictable at any volume.",
        ],
      },
      {
        chapterSlug: "scaling",
        slug: "security-and-governance",
        number: "3.4",
        title: "Enterprise security, privacy governance, and auditability",
        badge: "Governance",
        readingMinutes: 6,
        summary:
          "Enforce workspace isolation with PostgreSQL RLS, enterprise OAuth SSO, scoped API keys, immutable audit logs, and GDPR retention controls.",
        objective:
          "Satisfy internal security reviews with concrete technical controls implemented at the database, API, and identity layers.",
        blocks: [
          {
            heading: "Defense in depth from widget to database",
            paragraphs: [
              `Security cannot be bolted onto a support tool after launch. Every workspace query executes inside a PostgreSQL Row-Level Security context. The web widget verifies logged-in customer sessions via HS256 JWT tokens and defends anonymous endpoints with proof-of-work anti-spam checks and IP blocks.`,
              `API keys inherit explicit workspace permissions, support mandatory expiration timestamps, and can be revoked immediately.`,
            ],
          },
          {
            heading: "Identity, audit trails, and GDPR lifecycle",
            paragraphs: [
              `Enterprise deployments add OAuth SSO with back-channel logout, dedicated EU hosting instances, immutable audit logs recording sensitive configuration and permission changes, and self-service GDPR subject data export, redaction, erasure, and configurable retention policies.`,
              `When using BYOK with commercial zero-data-retention model agreements, customer conversations stay strictly under your own provider contract.`,
            ],
            checklist: [
              "Enforce RBAC roles and expiring API keys across automation scripts",
              "Enable HS256 JWT verified identity on authenticated widget embeds",
              "Document data retention windows and test GDPR subject export/erasure flows",
              "Require Enterprise dedicated EU hosting when regional data residency is mandatory",
            ],
          },
        ],
        keyTakeaways: [
          "PostgreSQL RLS enforces tenant isolation at the database engine layer.",
          "Verified widget identity, expiring API keys, and audit logs tighten operational governance.",
          "Built-in GDPR export, erasure, retention, and dedicated EU Enterprise hosting streamline compliance reviews.",
        ],
      },
    ],
  },
];

export const allBlueprintSections: BlueprintSection[] =
  blueprintChapters.flatMap((chapter) => chapter.sections);

export function getBlueprintChapter(
  chapterSlug: string,
): BlueprintChapter | undefined {
  return blueprintChapters.find((chapter) => chapter.slug === chapterSlug);
}

export function getBlueprintSection(
  chapterSlug: string,
  sectionSlug: string,
): { chapter: BlueprintChapter; section: BlueprintSection } | undefined {
  const chapter = getBlueprintChapter(chapterSlug);
  if (!chapter) return undefined;
  const section = chapter.sections.find((item) => item.slug === sectionSlug);
  if (!section) return undefined;
  return { chapter, section };
}

export function getAdjacentBlueprintSections(
  chapterSlug: string,
  sectionSlug: string,
): { prev: BlueprintSection | null; next: BlueprintSection | null } {
  const index = allBlueprintSections.findIndex(
    (item) => item.chapterSlug === chapterSlug && item.slug === sectionSlug,
  );
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? (allBlueprintSections[index - 1] ?? null) : null,
    next:
      index < allBlueprintSections.length - 1
        ? (allBlueprintSections[index + 1] ?? null)
        : null,
  };
}
