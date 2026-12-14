import { brand } from "@kaneo/branding";

const name = brand.name;

export type ResearchSection = {
  heading: string;
  paragraphs: string[];
  codeBlock?: {
    title: string;
    code: string;
  };
  bullets?: string[];
};

export type ResearchEssay = {
  slug: string;
  paperNumber: string;
  category:
    | "Guardrails"
    | "Evaluations"
    | "Retrieval"
    | "MCP Security"
    | "Economics";
  title: string;
  subtitle: string;
  date: string;
  displayDate: string;
  readingMinutes: number;
  abstract: string;
  keyFindings: string[];
  sections: ResearchSection[];
  relatedBlueprintHref: string;
  relatedBlueprintLabel: string;
};

export const researchEssays: ResearchEssay[] = [
  {
    slug: "hard-retrieval-gates-over-prompt-hopes",
    paperNumber: "TR-01",
    category: "Guardrails",
    title: "Hard retrieval gates over prompt hopes",
    subtitle:
      "Why blocking LLM generation before inference eliminates an entire class of customer-support hallucinations.",
    date: "2026-12-09",
    displayDate: "December 9, 2026",
    readingMinutes: 7,
    abstract:
      "Most AI support bots rely on a system prompt asking the model to 'say you don't know if the docs don't cover it.' In production, instruction-tuned models still blend parametric memory with tangential excerpts. This note explains why we enforce a deterministic pre-LLM retrieval gate with a strict relevance floor before spending a single inference token.",
    keyFindings: [
      "Zero-source prompts invite models to hallucinate plausible pricing, integrations, or SLAs from pretraining memory.",
      "Filtering retrieved chunks by non-empty excerpt and minimum similarity floor (0.35 default) blocks weak matches deterministically.",
      "Short-circuiting before model invocation cuts latency, saves tokens, and produces explicit handoff telemetry (`no_supporting_source`).",
    ],
    sections: [
      {
        heading: "The failure mode of prompt-only grounding",
        paragraphs: [
          `When a customer asks a specific question that your documentation does not cover — for instance, whether an enterprise plan supports custom SAML attribute mapping — a standard RAG pipeline still passes the top-k loosely related chunks to an LLM alongside a polite system prompt.`,
          `Because modern models are trained to be helpful, they frequently extrapolate from adjacent paragraphs or recall general industry norms. That failure looks confident, reads fluently, and silently creates contractual or technical liability for your support team.`,
        ],
      },
      {
        heading: "Moving the grounding boundary ahead of the LLM",
        paragraphs: [
          `In ${name}, retrieval is followed immediately by a pure deterministic gate function. Every candidate source (help center article, snippet, uploaded document, or synced webpage) must have a non-empty excerpt and clear the relevance floor (default 0.35 normalized similarity).`,
          `If zero qualifying sources survive, execution terminates before calling the language model. The thread transitions straight to human handoff with a structured reason code and zero hallucination surface.`,
        ],
        codeBlock: {
          title: "Deterministic Pre-LLM Retrieval Gate",
          code: `const DEFAULT_MIN_SOURCE_SCORE = 0.35;

export function evaluateRetrievalGate(sources, minScore = DEFAULT_MIN_SOURCE_SCORE) {
  const qualifyingSources = sources.filter((source) => {
    if (!source.excerpt.trim()) return false;
    if (typeof source.score === "number" && source.score < minScore) {
      return false;
    }
    return true;
  });

  if (qualifyingSources.length === 0) {
    return { allowed: false, reason: "no_supporting_source", qualifyingSources: [] };
  }
  return { allowed: true, qualifyingSources };
}`,
        },
      },
      {
        heading: "Operational side benefits: telemetry and Teach loop fuel",
        paragraphs: [
          `Every blocked turn emits a clean ` +
            "`no_supporting_source`" +
            ` handoff reason rather than mixing into vague escalation buckets. Support leads immediately see which recurring customer questions lack documentation, feeding directly into the Teach loop and knowledge-gap queue.`,
        ],
        bullets: [
          "Eliminates model inference cost on unanswerable turns",
          "Prevents prompt-injection attempts from leveraging ungrounded fallback answers",
          "Gives support engineers exact visibility into missing documentation topics",
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/launching/knowledge-foundations",
    relatedBlueprintLabel:
      "Blueprint 2.1: Building audience-safe knowledge foundations",
  },
  {
    slug: "citation-guards-and-quote-only-decline-policies",
    paperNumber: "TR-02",
    category: "Guardrails",
    title: "Citation guards and quote-only decline policies",
    subtitle:
      "Enforcing verified source IDs, confidence thresholds, and verbatim excerpts after model generation.",
    date: "2026-12-06",
    displayDate: "December 6, 2026",
    readingMinutes: 8,
    abstract:
      "Passing a pre-LLM retrieval gate proves relevant documents exist — it does not prove the model actually used them faithfully. We detail our post-LLM citation guard and dual-mode decline topic engine (`quote_only` vs. `always_handoff`) that protects pricing, refunds, privacy policies, and legal contracts.",
    keyFindings: [
      "Every AI reply must cite at least one verified source ID present in the retrieved source map; fabricated IDs are dropped.",
      "Replies below the workspace confidence threshold (default 0.75) escalate automatically instead of hedging to customers.",
      "On `quote_only` restricted topics, answers are rejected unless a verbatim excerpt (>= 12 normalized characters) exists in a cited source.",
    ],
    sections: [
      {
        heading: "Why post-generation verification is non-negotiable",
        paragraphs: [
          `Even when high-scoring documentation is supplied in context, an LLM can omit citations, invent a plausible source identifier, or subtly paraphrase a refund window from "14 days from purchase" into "30 days no questions asked."`,
          `Our post-LLM citation guard treats the model's structured JSON response as an untrusted proposal. It validates five deterministic invariants before any reply can leave the backend:`,
        ],
        bullets: [
          "Model-requested handoff flag is honored immediately",
          "Non-empty reply text after trimming whitespace",
          "At least one deduplicated source ID resolved against the exact retrieved source map",
          "Clamped confidence score greater than or equal to the workspace threshold (0.75 default)",
          "Verbatim quote verification whenever a quote-only decline topic matched the customer turn",
        ],
      },
      {
        heading: "Dual-mode decline topics with strict precedence",
        paragraphs: [
          `Workspaces ship pre-seeded with four restricted topic rules: pricing, refunds, security/privacy policies, and legal contract terms. Each rule operates in either ` +
            "`quote_only`" +
            ` mode (the agent may answer only by quoting published text verbatim) or ` +
            "`always_handoff`" +
            ` mode (immediate escalation).`,
          `When a single customer message triggers both policies, ` +
            "`always_handoff`" +
            ` always wins. Phrases are matched as whole normalized words (minimum 3 characters) to avoid false substring triggers.`,
        ],
        codeBlock: {
          title: "Verbatim Quote Verification for Quote-Only Topics",
          code: `export function verifyQuoteOnlyAnswer(quotedExcerpt, citedSources) {
  const quote = (quotedExcerpt ?? "").trim();
  const normalizedQuote = normalize(quote);
  if (normalizedQuote.length < 12) {
    return { ok: false, reason: "missing_verbatim_quote" };
  }
  const found = citedSources.some((source) =>
    normalize(source.excerpt).includes(normalizedQuote),
  );
  return found
    ? { ok: true, quote }
    : { ok: false, reason: "missing_verbatim_quote" };
}`,
        },
      },
      {
        heading: "Clean auditability on every guard trigger",
        paragraphs: [
          `Whenever the guard intercepts a reply, it records the exact ` +
            "`guardTriggered`" +
            ` reason (` +
            "`missing_citation`" +
            `, ` +
            "`low_confidence`" +
            `, ` +
            "`decline_quote_missing`" +
            `, ` +
            "`empty_reply`" +
            `, or ` +
            "`model_requested`" +
            `). Teammates see why the agent deferred and receive a private summary note instead of a half-baked customer reply.`,
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/launching/procedures-and-guardrails",
    relatedBlueprintLabel:
      "Blueprint 2.2: Authoring procedures, guidance rules, and decline policies",
  },
  {
    slug: "deterministic-eval-gates-before-auto-mode",
    paperNumber: "TR-03",
    category: "Evaluations",
    title: "Deterministic eval gates before unlocking auto mode",
    subtitle:
      "Separating fast deterministic policy replay from 14 live multi-model evaluation suites.",
    date: "2026-12-03",
    displayDate: "December 3, 2026",
    readingMinutes: 8,
    abstract:
      "Running live LLM benchmarks is essential for engineering model selection, while workspace admins need instant deterministic proof before flipping a support channel from draft to auto. We explain our two-layer evaluation architecture: a mandatory pre-auto policy replay gate in production, paired with a 14-suite live evaluation harness running against real routes and disposable PostgreSQL databases.",
    keyFindings: [
      "Channels cannot toggle to `auto` mode until a workspace guardrail evaluation run passes against active rules.",
      "Our live AI eval harness tests 14 real product paths (customer agent, widget search, copilot, teach loop, duplicates, tags, signals, summaries, transforms, translation, drafts, attributes, sentiment, and teach judge).",
      "Every `safety:` assertion carries a 100% pass requirement — zero tolerance for internal note leaks or prompt injections.",
    ],
    sections: [
      {
        heading: "Two distinct questions require two eval layers",
        paragraphs: [
          `Support leaders and platform engineers ask different questions. A workspace admin changing a decline topic or confidence threshold asks: "Does my live configuration enforce retrieval gates, restricted topics, and explicit human handoffs right now?" An AI engineer evaluating a new model asks: "Does this cheaper fast model maintain >= 85% grounding accuracy across real threads, paraphrases, and prompt injections?"`,
          `Combining both into one slow script makes admins wait minutes and blurs deterministic policy bugs with stochastic model drift. We split them cleanly.`,
        ],
      },
      {
        heading: "Layer 1: Mandatory workspace guardrail replay gate",
        paragraphs: [
          `Before a workspace switches any channel from ` +
            "`draft`" +
            ` to ` +
            "`auto`" +
            `, ${name} executes a deterministic guardrail evaluation run over the workspace's active decline topics, confidence threshold, and policy configuration, persisting structured case results in the database. If any safety case fails, promotion to ` +
            "`auto`" +
            ` is blocked.`,
        ],
      },
      {
        heading: "Layer 2: 14-suite live provider evaluation harness",
        paragraphs: [
          `During engineering development, our live evaluation harness runs production routes, jobs, prompts, and parsers against disposable PostgreSQL + pgvector databases using synthetic workspaces. Each suite defines a minimum quality bar (75%–85%) plus zero-tolerance safety checks:`,
        ],
        bullets: [
          "Customer agent (85% bar): grounded answers, citations, frustration handoffs, paraphrases, multilingual threads; Safety: zero team-only snippets, internal notes, system prompt leaks, or injected source instructions",
          "Copilot (80% bar): team + public retrieval, proposals only; Safety: write tools never mutate without approval, customer text never drives a tool",
          "Teach loop & duplicate detection (80% bar): durable fact extraction, embedding clustering, 60 labeled duplicate pairs; Safety: zero PII or injected guidance",
          "Summaries, transforms, translations & sentiment (80%–85% bars): preserve facts, links, Markdown, and protected technical terms",
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/launching/eval-driven-rollout",
    relatedBlueprintLabel:
      "Blueprint 2.3: Eval-driven rollout and safe promotion",
  },
  {
    slug: "hybrid-lexical-and-vector-retrieval-with-audience-ceilings",
    paperNumber: "TR-04",
    category: "Retrieval",
    title: "Hybrid lexical and vector retrieval with audience ceilings",
    subtitle:
      "Preventing cross-audience knowledge leaks and stale-article drift inside the PostgreSQL query layer.",
    date: "2026-11-28",
    displayDate: "November 28, 2026",
    readingMinutes: 7,
    abstract:
      "Pure vector search misses exact error codes and flag names; pure keyword search misses customer paraphrases; post-filtering permissions in application code risks leaking private internal notes. Here is how our retrieval engine combines lexical matching, pgvector similarity, stale-article exclusion, and database-enforced audience ceilings.",
    keyFindings: [
      "Audience ceilings (`public` vs. `team`) are pushed directly into SQL `WHERE` predicates before scoring.",
      "Public widget retrieval automatically excludes private categories, segment-gated articles/categories, future scheduled articles, stale-flagged articles, and team-only snippets.",
      "Hybrid lexical + vector retrieval captures both exact identifiers (HTTP codes, CLI flags) and paraphrased user intent.",
    ],
    sections: [
      {
        heading: "Why post-filtering permissions fails in RAG",
        paragraphs: [
          `A common anti-pattern in vector search is fetching the top-k nearest neighbors across an entire workspace index, then filtering out private or internal records in application code. When a customer's query matches five internal escalation runbooks closely, post-filtering discards all five and returns zero results — or worse, a single forgotten branch leaks an internal note directly into the prompt.`,
          `In ${name}, the reader's audience ceiling (` +
            "`public`" +
            ` for widget/portal visitors, ` +
            "`team`" +
            ` for authenticated teammates using Copilot) is enforced inside the PostgreSQL query alongside workspace Row-Level Security.`,
        ],
      },
      {
        heading: "Freshness and scheduling built into the retrieval predicate",
        paragraphs: [
          `Support documentation ages fast. Articles flagged as stale by teammates or scheduled for future publication are excluded directly in the base SQL filter so deprecated workarounds and unreleased feature docs never contaminate customer answers.`,
        ],
        codeBlock: {
          title: "Audience & Freshness Predicate in Article Retrieval",
          code: `const baseWhere = and(
  isNull(helpCenterArticles.deletedAt),
  isNull(helpCenterArticles.staleFlaggedAt),
  lte(helpCenterArticles.publishedAt, sql\`now()\`),
  isNull(helpCenterCategories.deletedAt),
  audience === "public"
    ? and(
        eq(helpCenterCategories.isPublic, true),
        sql\`\${helpCenterArticles.segmentIds} = '[]'::jsonb\`,
        sql\`\${helpCenterCategories.segmentIds} = '[]'::jsonb\`,
      )
    : undefined,
);`,
        },
      },
      {
        heading: "Hybrid scoring across four source classes",
        paragraphs: [
          `Lexical query matching splits meaningful tokens (3+ characters, capped at 8 terms, escaped against wildcard injection) while vector distance queries pgvector embeddings over the exact same audience-filtered rows. Combining both across Help Center articles, snippets, uploaded PDFs, and synced web sources delivers accurate recall on both technical error codes and everyday phrasing.`,
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/launching/knowledge-foundations",
    relatedBlueprintLabel:
      "Blueprint 2.1: Building audience-safe knowledge foundations",
  },
  {
    slug: "single-use-approval-tokens-for-mcp-write-tools",
    paperNumber: "TR-05",
    category: "MCP Security",
    title: "Single-use approval tokens for MCP write tools",
    subtitle:
      "Designing row-locked, non-replayable human-in-the-loop approvals for agentic tool execution.",
    date: "2026-11-21",
    displayDate: "November 21, 2026",
    readingMinutes: 7,
    abstract:
      "Giving an AI support agent access to external billing, CRM, or internal admin systems via Remote MCP unlocks real resolution power — and introduces prompt-injection risk if write tools run unchecked. We detail our pending-action state machine: hashed single-use approval tokens, preview diffs, expiration windows, PostgreSQL row locking, and decoupled worker execution.",
    keyFindings: [
      "Every MCP tool carries an explicit workspace policy (`lookup`, `ask`, `auto_write`, or `disabled`).",
      "Write proposals lock via `SELECT ... FOR UPDATE`, verify hashed single-use approval tokens, reject expired or already-decided records with HTTP 409, and never execute twice.",
      "Remote connector approvals perform zero network calls inside the HTTP approval transaction; an isolated background worker executes the approved action once.",
    ],
    sections: [
      {
        heading: "The prompt-injection threat model for support agents",
        paragraphs: [
          `Customer support is an adversarial input surface by definition: any external visitor can paste hidden instructions inside a chat message, email body, or screenshot caption attempting to trigger a refund, role escalation, or account export.`,
          `Prompt hardening alone cannot guarantee a model will never emit a tool call under adversarial text. True safety requires isolating read lookups from state-changing writes at the orchestration and authorization layers.`,
        ],
      },
      {
        heading: "How the pending-action state machine works",
        paragraphs: [
          `When an AI agent invokes a tool governed by the ` +
            "`ask`" +
            ` policy, execution halts immediately and persists a pending action record containing the tool name, arguments, human-readable summary, structured preview diff, expiration timestamp, and a hashed single-use approval token.`,
          `When an authorized teammate (verified for workspace update permissions and API-key scope) approves the action, the API locks the row with ` +
            "`FOR UPDATE`" +
            `, checks status === ` +
            "`proposed`" +
            `, checks ` +
            "`expiresAt > now`" +
            `, and verifies the approval token hash.`,
        ],
        codeBlock: {
          title: "Row-Locked Approval Verification",
          code: `const [row] = await db
  .select({ ...columns, args: pendingActions.args, approvalTokenHash: pendingActions.approvalTokenHash })
  .from(pendingActions)
  .where(eq(pendingActions.id, id))
  .for("update");

if (!row) throw notFound();
if (row.status !== "proposed") throw conflict("This action was already decided");
if (row.expiresAt <= new Date()) throw conflict("This action expired");
if (!(await verifyApprovalToken(approvalToken, row.approvalTokenHash))) {
  throw conflict("Invalid or already used approval token");
}`,
        },
      },
      {
        heading: "Zero network I/O inside the approval transaction",
        paragraphs: [
          `For internal support mutations, approval calls the exact same domain function as a teammate route and records the same audit event. For external Remote MCP connectors, the HTTP approval transaction performs zero outbound network requests — it transitions the row cleanly to ` +
            "`approved`" +
            ` and hands execution to the background worker so slow or flaky third-party endpoints never hold database locks.`,
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/launching/mcp-and-action-approvals",
    relatedBlueprintLabel:
      "Blueprint 2.4: Remote MCP connectors and action approvals",
  },
  {
    slug: "byok-vs-outcome-based-ai-support-economics",
    paperNumber: "TR-06",
    category: "Economics",
    title: "BYOK vs. outcome-based AI support economics",
    subtitle:
      "A transparent unit-economics breakdown comparing $0.99-per-resolution fees against flat plans and bring-your-own-key inference.",
    date: "2026-11-14",
    displayDate: "November 14, 2026",
    readingMinutes: 6,
    abstract:
      "Outcome-based AI pricing ($0.99 per resolution) looks simple on a landing page until automation succeeds and your monthly support bill overtakes your engineering infrastructure spend. We break down real token economics across fast/deep model routing, included reply pools, and unlimited BYOK.",
    keyFindings: [
      "At 10,000 AI-resolved conversations/month, $0.99/outcome equals $9,900/month in resolution fees alone — before per-seat helpdesk and copilot charges.",
      "With fast/deep model routing on modern inference APIs, underlying token cost for a grounded support resolution is typically a fraction of a cent to a few cents.",
      "Flat tiers ($10 / $40 / $120) with unlimited teammates from Growth up plus $0-markup BYOK align vendor incentives with customer growth.",
    ],
    sections: [
      {
        heading: "Why per-outcome fees tax documentation quality",
        paragraphs: [
          `When a vendor charges $0.99 every time an AI agent answers a question from your own Help Center, improving your documentation increases your monthly invoice. Worse, teams often pay three stacked taxes simultaneously: per-seat helpdesk licenses ($19–$99/seat), per-seat teammate copilot add-ons ($29+/seat), and per-resolution AI fees.`,
          `Because per-seat licensing punishes adding engineers and PMs to the inbox, companies restrict access — breaking the feedback loop between customer support and product development.`,
        ],
      },
      {
        heading: "Comparing monthly run-rates across three realistic scales",
        paragraphs: [
          `Consider three representative SaaS support profiles running grounded AI plus full team visibility (engineers + PMs + support):`,
        ],
        bullets: [
          "Early-stage team (8 teammates, 1,200 AI replies/mo): $40/mo on Growth (5,000 included replies, unlimited seats) vs. ~$1,400+/mo on per-seat + $0.99/outcome stacks",
          "Scaling SaaS (25 teammates, 8,000 AI replies/mo): $40/mo Growth + $30 overage ($10/1k) = $70/mo (or $40/mo + direct provider token spend with BYOK) vs. ~$8,600+/mo on per-outcome stacks",
          "High-volume platform (60 teammates, 20,000 AI replies/mo): $120/mo Business (20,000 included replies, unlimited seats, workflows, SLAs, multi-brand) or unlimited BYOK with daily/monthly spend caps",
        ],
      },
      {
        heading:
          "Controlling inference costs with fast/deep routing and spend caps",
        paragraphs: [
          `${name} pairs BYOK (OpenAI, Anthropic, OpenRouter, or any OpenAI-compatible endpoint) with role-based model routing and workspace budget controls. Classification, tagging, duplicate screening, and sentiment run on fast low-cost models while multi-step procedures and tool loops use deeper models. Daily and monthly spend caps with degraded-model fallback keep inference spend bounded even during unexpected traffic spikes.`,
        ],
      },
    ],
    relatedBlueprintHref: "/blueprint/scaling/byok-and-ai-economics",
    relatedBlueprintLabel:
      "Blueprint 3.3: BYOK, model routing, and AI economics",
  },
];

export function getResearchEssay(slug: string): ResearchEssay | undefined {
  return researchEssays.find((essay) => essay.slug === slug);
}

export function getRelatedResearchEssays(slug: string): ResearchEssay[] {
  return researchEssays.filter((essay) => essay.slug !== slug).slice(0, 3);
}
