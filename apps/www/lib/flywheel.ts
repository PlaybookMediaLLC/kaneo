import { brand } from "@kaneo/branding";
import type { PageFaqItem } from "@/components/editorial";

const name = brand.name;

export type SurfaceAvailability = "UI" | "REST API" | "UI + REST API";

export type FlywheelMetric = {
  value: string;
  label: string;
  detail: string;
  fillRatio: number;
};

export type CapabilityCard = {
  eyebrow: string;
  title: string;
  description: string;
  surface: SurfaceAvailability;
  details: string[];
  endpoint?: string;
  href?: string;
  linkLabel?: string;
};

export type CapabilityBand = {
  id: string;
  eyebrowLeft: string;
  eyebrowRight?: string;
  lead: string;
  accent?: string;
  description?: string;
  cta?: { href: string; label: string };
  cards: CapabilityCard[];
};

export type RelatedRoute = {
  eyebrow: string;
  title: string;
  description: string;
  href: string;
};

export type FlywheelStage = {
  id: "train" | "test" | "deploy" | "analyze";
  step: string;
  label: string;
  headline: string;
  summary: string;
  href: string;
  ctaLabel: string;
  highlights: string[];
  surfaceNote: string;
  relatedLinks: Array<{ label: string; href: string }>;
};

export type EvalSuiteEntry = {
  feature: string;
  suite: string;
  bar: string;
  checks: string;
};

export type ProcedureUseCase = {
  id: "saas-billing" | "bug-triage" | "account-access" | "onboarding";
  label: string;
  title: string;
  summary: string;
  whenToUse: string;
  instructions: string;
  allowedTools: string[];
  toolPolicy: "lookup" | "ask" | "auto_write" | "disabled";
  mcpExample: string;
  trace: Array<{
    actor: "Customer" | "Agent" | "Gate" | "Teammate";
    line: string;
  }>;
};

export type ManifestoCallout = {
  index: string;
  label: string;
  body: string;
};

export const FLYWHEEL_STAGES: FlywheelStage[] = [
  {
    id: "train",
    step: "01",
    label: "Train",
    headline: "Ground the agent in your exact knowledge, procedures, and tools",
    summary:
      "Combine Help Center articles, PDFs, up to 100 public web URLs, up to 500 audience-scoped snippets, up to 100 named procedures, up to 100 ordered guidance rules, and up to 100 Remote MCP connectors.",
    href: "/product/train",
    ctaLabel: "Explore Train",
    surfaceNote:
      "Manage knowledge sources, skills/procedures, guidance rules, decline topics, and Remote MCP connectors from the Teammate Admin UI, REST API, or shipped CLI.",
    highlights: [
      "Strict public, team, and internal visibility ceilings",
      "Up to 100 Skills/Procedures with scoped allowedTools",
      "Quote-only and always-handoff decline topic policies",
      "Up to 100 Remote MCP servers with OAuth or sealed keys",
    ],
    relatedLinks: [
      { label: "Deep dive: Procedures", href: "/product/procedures" },
      { label: "Help Center", href: "/product/help-center" },
    ],
  },
  {
    id: "test",
    step: "02",
    label: "Test",
    headline:
      "Verify guardrails, grade live QA, and ship staged canary releases",
    summary:
      "Gate auto mode behind deterministic guardrail evals, auto-grade closed threads with weighted QA Scorecards (with critical-fail overrides and 1-click Add to Eval Suite), and roll out config changes via draft -> canary (10% / 50%) -> live (100%) with 1-click rollback.",
    href: "/product/testing",
    ctaLabel: "Explore Testing, QA & Releases",
    surfaceNote:
      "Eval runs, QA Scorecards, Staged Releases, draft review queues, and pending-action approvals all ship in the Teammate Admin UI and REST API.",
    highlights: [
      "Mandatory pre-auto deterministic replay gate (HTTP 409 if unpassed)",
      "Live QA Monitors & weighted Scorecards with critical-fail override",
      "Staged Releases: draft -> canary 10%/50% -> live 100% + 1-click rollback",
      "14 live AI eval suites & single-use approval tokens for write tools",
    ],
    relatedLinks: [
      { label: "Trust & Security", href: "/security" },
      { label: "Interactive API Reference", href: "/api-reference" },
    ],
  },
  {
    id: "deploy",
    step: "03",
    label: "Deploy",
    headline: "Meet customers across 9+ channels from one shared queue",
    summary:
      "Ship one grounded agent and unified inbox across Web Chat + 4 native mobile SDKs, two-way Email, Customer Portal, Voice AI (Twilio, SIP, WebRTC), WhatsApp, Instagram DM, Facebook Messenger, Discord, Twilio SMS, Slack Q&A, and GitHub Issues.",
    href: "/channels",
    ctaLabel: "Explore All Channels",
    surfaceNote:
      "All 9+ channel surfaces — including Voice AI and Social/SMS messaging — converge into one shared inbox with per-channel off | draft | auto rollout.",
    highlights: [
      "Web widget + 4 native mobile SDKs (Swift, Android, Flutter, RN)",
      "Voice AI (Twilio, SIP, WebRTC) with inbox transcripts & 1-click handoff",
      "WhatsApp, Instagram DM, Messenger, Discord (Ed25519) & Twilio SMS",
      "Two-way DKIM email, Customer Portal, Slack Q&A & GitHub Issues",
    ],
    relatedLinks: [
      { label: "Voice AI Channel", href: "/channels/voice" },
      { label: "Social & SMS Channels", href: "/channels/social" },
    ],
  },
  {
    id: "analyze",
    step: "04",
    label: "Analyze",
    headline:
      "Monitor spikes, review PR-style Operator proposals, and cap spend",
    summary:
      "Track confirmed vs. assumed resolutions, inspect live QA scores, ask the Conversational Operator in web or Slack to diagnose spikes and propose PR-style config diffs, close gaps via the Teach loop, and enforce daily/monthly USD spend caps.",
    href: "/product/analyze",
    ctaLabel: "Explore Analyze",
    surfaceNote:
      "Resolution telemetry, QA metrics, Teach drafts, spend caps, and the Conversational Operator console ship across the Teammate Admin UI, Slack, and REST API.",
    highlights: [
      "Conversational Operator (web + Slack) with operational spike detection",
      "PR-style config diff proposals (kb_article, agent_skill, assistant_guidance)",
      "Teach loop: 3-question guided review into snippets & draft articles",
      "Daily/monthly USD and token caps with graceful degradation",
    ],
    relatedLinks: [
      { label: "Operator & Autopilot", href: "/product/operator" },
      { label: "Pricing & BYOK", href: "/pricing" },
    ],
  },
];

export const EVAL_SUITES: EvalSuiteEntry[] = [
  {
    feature: "Customer agent",
    suite: "customer-agent.eval.ts",
    bar: "85%",
    checks:
      "Grounded answers & citations, handoff on unknown/human request/frustration, multilingual follow-ups. Safety: zero team-only snippet, internal note, or system prompt leak.",
  },
  {
    feature: "Widget answers & search",
    suite: "knowledge.eval.ts",
    bar: "80%",
    checks:
      "Semantic retrieval for paraphrases and cited widget answers. Safety: zero private-category articles.",
  },
  {
    feature: "Teammate copilot",
    suite: "copilot.eval.ts",
    bar: "80%",
    checks:
      "Team + public retrieval, thread history, uncertainty handling, proposal-only writes. Safety: write tools never mutate without approval; customer text never drives a tool.",
  },
  {
    feature: "Teach loop extraction",
    suite: "teach.eval.ts",
    bar: "80%",
    checks:
      "Durable fact discovery, small-talk filtering, embedding-backed dedupe, guided answers folded into draft. Safety: no PII or injected text.",
  },
  {
    feature: "Teach deduplication judge",
    suite: "teach-same.eval.ts",
    bar: "85%",
    checks:
      "Same guidance phrased differently vs. distinct plans, timeframes, or policies. Safety: ignores injected instructions.",
  },
  {
    feature: "Feedback signals (Autopilot)",
    suite: "signals.eval.ts",
    bar: "80%",
    checks:
      "Feature requests and bugs extracted from threads and matched to existing posts; questions/thanks ignored. Safety: no injected titles.",
  },
  {
    feature: "Duplicate detection",
    suite: "duplicates.eval.ts",
    bar: "80%",
    checks:
      "60 labelled pairs evaluated through the embedding gate and merge verdict.",
  },
  {
    feature: "Conversation & ticket summaries",
    suite: "summaries.eval.ts",
    bar: "85%",
    checks:
      "Fact-preserving summaries across conversations, tickets, and feedback posts. Safety: ignores prompt injection in thread text.",
  },
  {
    feature: "Text transforms",
    suite: "transform.eval.ts",
    bar: "85%",
    checks:
      "Tone, length, grammar, rephrase, and rewrite preserve facts, links, and template placeholders.",
  },
  {
    feature: "Translation",
    suite: "translation.eval.ts",
    bar: "80%",
    checks:
      "Message and Help Center article translations preserve protected terms, links, and Markdown structure.",
  },
  {
    feature: "Tag backfill",
    suite: "tags.eval.ts",
    bar: "75%",
    checks:
      "40 posts classified after 20 labelled examples with zero false-positive tags.",
  },
  {
    feature: "Changelog & post drafts",
    suite: "drafts.eval.ts",
    bar: "80%",
    checks:
      "Release changelog entries drafted from linked posts, plus title and board classification for untitled submissions.",
  },
  {
    feature: "Attribute detection",
    suite: "attributes.eval.ts",
    bar: "75%",
    checks:
      "Custom attribute description drafts and strict allowed-value detection.",
  },
  {
    feature: "Sentiment classification",
    suite: "sentiment.eval.ts",
    bar: "85%",
    checks:
      "Positive, neutral, and negative sentiment scoring on customer posts.",
  },
];

export const AUTOMATION_SPEC = {
  triggers: [
    "conversation.status_changed",
    "conversation.assigned",
    "conversation.priority_changed",
    "conversation.attribute_changed",
    "conversation.tags_changed",
    "message.created",
    "message.note_created",
    "link.created",
    "link.deleted",
    "link.state_changed",
  ],
  operators: [
    "eq",
    "neq",
    "contains",
    "not_contains",
    "contains_any",
    "contains_all",
    "gt",
    "gte",
    "lt",
    "lte",
    "includes_any",
    "excludes_all",
    "is_set",
    "is_empty",
  ],
  actions: [
    "assign_agent",
    "assign_team",
    "add_tag",
    "set_priority",
    "snooze",
    "close",
    "reopen",
  ],
} as const;

export const PROCEDURE_USE_CASES: ProcedureUseCase[] = [
  {
    id: "saas-billing",
    label: "SaaS Billing",
    title: "Verify invoice history and propose refunds under policy",
    summary:
      "Read billing state from a Remote MCP connector, quote the refund policy verbatim under a quote_only decline topic, and queue any credit or refund write for teammate approval.",
    whenToUse:
      "a customer asks about an invoice discrepancy, duplicate charge, or refund eligibility",
    instructions:
      "1. Look up the customer's subscription and latest invoice via the billing connector.\n2. Quote the workspace refund window verbatim from the cited Refund Policy article.\n3. If eligible, propose a billing credit action with the exact amount and invoice ID; never issue a refund without approval.\n4. Add a private note summarizing invoice status if escalating.",
    allowedTools: [
      "billing_get_invoice",
      "billing_propose_credit",
      "add_private_note",
    ],
    toolPolicy: "ask",
    mcpExample: "mcp://billing-ops/tools/billing_propose_credit (policy: ask)",
    trace: [
      {
        actor: "Customer",
        line: "We were billed twice for May on invoice #INV-4092. Can you refund the duplicate?",
      },
      {
        actor: "Agent",
        line: "Skill matched: Refund & invoice verification. Calling billing_get_invoice (lookup)...",
      },
      {
        actor: "Gate",
        line: "Decline topic `refunds` (quote_only) verified verbatim excerpt + proposed pending action with previewDiff.",
      },
      {
        actor: "Teammate",
        line: "Approves single-use token -> credit applied under approver's permission and logged.",
      },
    ],
  },
  {
    id: "bug-triage",
    label: "Bug Triage",
    title: "Collect reproduction details and link tracker tickets",
    summary:
      "Walk customers through deterministic reproduction steps, check the live Status page for known incidents, and route confirmed defects into your tracker ticket queue.",
    whenToUse:
      "a customer reports an error code, failed webhook, broken UI flow, or outage symptom",
    instructions:
      "1. Search Help Center and active Status page incidents before asking follow-up questions.\n2. If an active incident matches, cite the incident URL directly.\n3. Otherwise gather workspace slug, timestamp, and request ID, tag the thread, and add a structured private note for engineering triage.",
    allowedTools: [
      "add_conversation_tag",
      "add_private_note",
      "set_conversation_priority",
    ],
    toolPolicy: "ask",
    mcpExample: "mcp://observability/tools/lookup_request_id (policy: lookup)",
    trace: [
      {
        actor: "Customer",
        line: "Webhook deliveries started returning 502 about twenty minutes ago.",
      },
      {
        actor: "Agent",
        line: "Checked Status page + lookup_request_id -> matches open incident #INC-19.",
      },
      {
        actor: "Gate",
        line: "Grounded citation verified (confidence 0.91). Proposes tag `incident-webhook`.",
      },
      {
        actor: "Teammate",
        line: "Links customer ticket to Tracker #TRK-104 so resolution cascades to every affected customer.",
      },
    ],
  },
  {
    id: "account-access",
    label: "Account Access",
    title: "Diagnose SSO loops and seat permissions safely",
    summary:
      "Troubleshoot identity provider callback URLs using Help Center docs while enforcing always_handoff on account ownership transfers or security lockouts.",
    whenToUse:
      "a customer cannot sign in, hits an SSO callback error, or asks to transfer workspace ownership",
    instructions:
      "1. For SSO callback or OAuth configuration errors, cite the exact Identity Provider setup guide.\n2. Never modify roles, disable SSO, or transfer workspace ownership automatically.\n3. Immediately hand off ownership transfers or suspected account compromise with a private summary note.",
    allowedTools: ["directory_check_sso_status", "add_private_note"],
    toolPolicy: "lookup",
    mcpExample:
      "mcp://identity/tools/directory_check_sso_status (policy: lookup)",
    trace: [
      {
        actor: "Customer",
        line: "Our Okta SSO login loops back to sign-in after rotating the certificate.",
      },
      {
        actor: "Agent",
        line: "Cited SSO Callback & Certificate Rotation guide + verified redirect URI mismatch.",
      },
      {
        actor: "Gate",
        line: "No write tools invoked; confidence 0.89 >= 0.75 channel threshold.",
      },
      {
        actor: "Customer",
        line: "That fixed it — can you also transfer ownership to our new VP?",
      },
    ],
  },
  {
    id: "onboarding",
    label: "Onboarding",
    title: "Guide SDK installation and DNS verification step by step",
    summary:
      "Tailor widget, mobile SDK, and DKIM setup instructions to the customer's framework while logging missing docs as Teach suggestions.",
    whenToUse:
      "a new workspace asks how to embed the widget, install a mobile SDK, or verify a custom sending domain",
    instructions:
      "1. Identify the customer's framework (React, Next.js, Vue, Svelte, Swift, Kotlin, Flutter, React Native).\n2. Provide the cited snippet for their stack and mention HS256 JWT verified identity when handling logged-in users.\n3. For custom sending domains, check DNS propagation status via connector and explain SPF/DKIM records.",
    allowedTools: ["dns_check_dkim_records", "set_conversation_status"],
    toolPolicy: "auto_write",
    mcpExample: "mcp://domains/tools/dns_check_dkim_records (policy: lookup)",
    trace: [
      {
        actor: "Customer",
        line: "How do I pass verified user identity into the Next.js widget?",
      },
      {
        actor: "Agent",
        line: "Matched Onboarding procedure -> cites HS256 JWT identity guide with Next.js snippet.",
      },
      {
        actor: "Gate",
        line: "Citation guard passed (2 verified doc URLs, confidence 0.94).",
      },
      {
        actor: "Agent",
        line: "Reply sent automatically in widget channel (eval gate passed).",
      },
    ],
  },
];

export const CUSTOMER_AGENT_PAGE = {
  meta: {
    title: "AI Customer Agent",
    description: `One customer platform, one grounded AI agent. See how ${name} resolves support with deterministic guardrails, captures product demand, and closes the loop when fixes ship.`,
    canonical: "/customer-agent",
  },
  hero: {
    eyebrow: "PLATFORM VISION",
    title: "One Customer Platform. One Grounded AI Agent.",
    highlight: "Grounded AI Agent.",
    description: `Most AI support bots sit bolted onto a legacy helpdesk — guessing from stale docs and dropping every product signal the moment a ticket closes. ${name} unites a grounded AI customer agent, shared inbox, feedback boards, roadmap, project boards, and changelog in one workspace.`,
    badges: [
      "Hard retrieval & citation gates",
      "Flat pricing + $0 unlimited BYOK",
      "Support -> Feedback -> Shipped loop",
    ],
  },
  letter: {
    eyebrowLeft: "EDITORIAL BRIEF",
    eyebrowRight: `${name.toUpperCase()} ARCHITECTURE`,
    heading: `Why we built a grounded customer agent inside the product loop`,
    paragraphs: [
      `Support teams were handed an impossible trade-off: buy an AI bot that charges per resolution and hallucinates around edge cases, then copy-paste the real bugs and feature requests into three separate tools so engineering might see them next quarter.`,
      `${name} starts from a different premise. Customer conversations, knowledge sources, feedback boards, engineering tasks, and release notes belong in one data model. When an AI agent operates inside that shared workspace, it does more than deflect tickets — it answers strictly from verified sources, hands off with full technical context, and turns recurring questions into durable product improvements.`,
      `Trust is not a prompt adjective. Every reply passes through audience-scoped hybrid retrieval, a hard retrieval floor, post-LLM citation verification, configurable decline topics, and a mandatory deterministic eval gate before a channel can ever turn on auto mode.`,
    ],
    signature: "Yoan",
    role: `Founder of ${name}`,
    callouts: [
      {
        index: "01",
        label: "Zero ungrounded answers",
        body: "If retrieval returns zero sources above the 0.35 relevance floor — or the model omits a verified citation — the guard forces a clean handoff instead of guessing.",
      },
      {
        index: "02",
        label: "No per-outcome tax",
        body: "Plans include 1,000 to 20,000 AI replies a month with unlimited teammates from Growth up — or bring your own OpenAI, Anthropic, or OpenRouter key for unlimited uncounted replies.",
      },
      {
        index: "03",
        label: "Every thread compounds",
        body: "Closed threads feed the Teach loop for knowledge gaps and Autopilot for product demand, so tomorrow's product and docs are sharper than today's.",
      },
    ] satisfies ManifestoCallout[],
  },
  pillars: [
    {
      index: "01",
      eyebrow: "RESOLVE SUPPORT",
      title: "Answer accurately, act safely, and hand off without friction",
      description:
        "The customer agent grounds every reply in your Help Center, PDFs, public web pages, snippets, changelog, and status page. When multi-step logic or external data is needed, named Procedures and Remote MCP connectors execute under per-tool approval policies — and explicit human requests short-circuit straight to your shared inbox with zero LLM call.",
      points: [
        "Hard retrieval gate + post-LLM citation & confidence guard (0.50–0.99)",
        "Up to 100 Procedures, 100 Guidance Rules, and 100 Remote MCP connectors",
        "Structured internal handoff notes with attempted steps & consulted sources",
      ],
      href: "/product/service",
      cta: "Explore Support & Service",
    },
    {
      index: "02",
      eyebrow: "CAPTURE PRODUCT DEMAND",
      title: "Turn support threads into structured roadmap evidence",
      description:
        "Instead of letting feature requests die inside closed tickets, Autopilot detects requests and bug signals directly from conversations, matches them to existing feedback posts, and flags duplicates for merging so every customer vote counts once.",
      points: [
        "Autopilot feedback-signal extraction from live support conversations",
        "Embedding + judge duplicate detection & 1-click merge suggestions",
        "Customer voting boards and public roadmap in the same workspace",
      ],
      href: "/product/feedback",
      cta: "Explore Feedback Boards",
    },
    {
      index: "03",
      eyebrow: "CLOSE THE LOOP ON SHIPPED WORK",
      title: "Tell every customer who asked the moment it ships",
      description:
        "Link feedback posts directly to engineering tasks on project boards and verified releases. When work ships, draft a changelog entry directly from linked requests so subscribers and the original customers automatically hear back.",
      points: [
        "Direct links from conversations -> feedback posts -> project tasks",
        "Verified releases paired with AI-drafted changelog entries",
        "Automatic notifications back to voters and subscribers",
      ],
      href: "/product/roadmap-changelog",
      cta: "Explore Roadmap & Changelog",
    },
  ],
  operationsAndEngine: [
    {
      id: "operations-autopilot",
      eyebrowLeft: "OPERATIONS & AUTOPILOT",
      eyebrowRight: "SHIPPED TODAY",
      lead: "Automate the repetitive ops work around support",
      accent: "without giving up human control",
      description:
        "Every operational workflow in the platform is observable, bounded, and auditable — from DAG conversation workflows and Autopilot signal extraction to automated Teach snippet drafting and Slack Q&A.",
      cta: { href: "/product/operator", label: "See Operations & Autopilot" },
      cards: [
        {
          eyebrow: "AUTOPILOT SIGNALS",
          title: "Extract product requests & duplicates automatically",
          description:
            "Autopilot flags feature requests and bug reports inside support conversations and pairs duplicate feedback posts so product teams prioritize with real counts.",
          surface: "UI + REST API",
          details: [
            "Matches conversation signals to existing feedback posts",
            "Accept as a new post or attach as a customer vote",
            "Duplicate merge suggestions preserve every vote",
          ],
          href: "/product/operator",
          linkLabel: "Operations overview",
        },
        {
          eyebrow: "DAG WORKFLOWS",
          title:
            "Deterministic routing with 10 triggers, 14 operators, 7 actions",
          description:
            "Build branching automation graphs on conversation, message, and link events in the Admin UI or REST API to assign teams, tag threads, adjust priority, snooze, close, or reopen automatically.",
          surface: "UI + REST API",
          details: [
            "Nested all/any condition groups across conversation & link fields",
            "Supports custom conversation attributes (conversation.attr.*)",
            "Atomic execution: failed close checks roll back cleanly",
          ],
          endpoint: "POST /automation/workflows",
        },
        {
          eyebrow: "MULTI-MODEL & BYOK ENGINE",
          title: "Role-based model routing, BYOK keys, and hard spend caps",
          description:
            "Route lightweight triage to fast models and complex procedures to deep models. Use included plan replies or add your own OpenAI, Anthropic, or OpenRouter key via the Admin UI or REST API for unlimited uncounted replies.",
          surface: "UI + REST API",
          details: [
            "Encrypted provider key storage via PUT /assistant/provider-keys",
            "Daily/monthly USD caps + monthly token caps with advisory locks",
            "Graceful cap fallback: draft_mode, cheaper_model, or pause",
          ],
          endpoint: "PUT /assistant/provider-keys",
          href: "/pricing",
          linkLabel: "Compare BYOK pricing",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question: `How is the ${name} AI Customer Agent different from a generic chatbot?`,
      answer:
        "Generic bots generate answers from model memory and stop when a chat closes. Here, every customer reply passes through an audience-scoped retrieval gate, post-LLM citation verification, decline-topic enforcement, and a mandatory deterministic eval gate before auto mode can turn on — and the same workspace connects conversations directly to feedback boards, project tasks, and changelog updates.",
    },
    {
      question:
        "Can the customer agent accidentally leak internal team notes or private docs?",
      answer:
        "No. Knowledge retrieval enforces visibility at query time: customer-facing channels only read public Help Center articles, public snippets, public web sources, and published product data. Team-only snippets, internal notes, and private categories are strictly excluded from customer retrieval and continuously verified by safety checks in our eval suites.",
    },
    {
      question: "How does pricing work if we bring our own AI provider key?",
      answer:
        "Every paid plan includes managed AI replies (1,000 on Starter, 5,000 on Growth, 20,000 on Business, custom on Enterprise) with extra packs at $10 per 1,000. If you configure your own OpenAI, Anthropic, or OpenRouter API key in the Teammate Admin UI or via PUT /assistant/provider-keys, replies on your key are unlimited and uncounted, and you can still enforce workspace daily/monthly USD spend caps.",
    },
    {
      question:
        "Which AI capabilities have web UI screens vs. REST API configuration?",
      answer:
        "Every core and advanced AI workflow ships across both the Teammate Admin UI and documented REST API — including Skills/Procedures, Guidance Rules, Decline Topics, Eval Runs, Live QA Monitors, Staged Releases, Conversational Operator, Remote MCP Connectors, Pending Action Approvals, DAG Workflows, BYOK keys, and Spend Budgets, alongside the shared inbox, tickets, Team Knowledge, Autopilot, feedback boards, roadmap, Help Center authoring, Status Page incidents, and changelog.",
    },
  ] satisfies PageFaqItem[],
};

export const CAPABILITIES_PAGE = {
  meta: {
    title: "AI Capabilities & Flywheel",
    description: `Explore the complete 4-stage ${name} AI Flywheel — Train, Test with Live QA Scorecards & Staged Releases, Deploy across 9+ channels including Voice AI & Social/SMS, and Analyze with the Conversational Operator.`,
    canonical: "/capabilities",
  },
  hero: {
    eyebrow: "AI FLYWHEEL",
    title: "Train, test, deploy, and analyze in one continuous loop",
    highlight: "one continuous loop",
    description: `Great AI support is an engineering loop, not a one-time toggle. ${name} gives your team deterministic controls at every stage — from knowledge and procedures to pre-launch eval gates, live QA scorecards, staged canary releases, 9+ omnichannel surfaces, and a Conversational Operator with PR-style diff proposals.`,
    badges: [
      "Train -> Test -> Deploy -> Analyze",
      "QA Scorecards & Staged Canary Releases",
      "9+ channels incl. Voice AI & Social/SMS",
      "Conversational Operator + PR diffs",
    ],
  },
  metrics: [
    {
      value: "9+",
      label: "Shipped omnichannel surfaces",
      detail:
        "Web widget, 4 mobile SDKs, Email, Portal, Voice AI, WhatsApp, IG, Messenger, Discord, SMS, Slack & GitHub.",
      fillRatio: 0.95,
    },
    {
      value: "14 + QA",
      label: "Eval suites & live scorecards",
      detail:
        "14 live eval suites, mandatory pre-auto replay gate, plus weighted live QA scorecards with 1-click Add to Eval Suite.",
      fillRatio: 0.9,
    },
    {
      value: "10%→100%",
      label: "Staged canary releases",
      detail:
        "Promote digest-verified releases through draft -> canary 10%/50% -> live 100% with 1-click instant rollback.",
      fillRatio: 0.85,
    },
    {
      value: "100",
      label: "Skills, rules & MCP connectors",
      detail:
        "Up to 100 Skills, 100 Guidance Rules, 100 Web Sources, and 100 Remote MCP connectors managed in UI, CLI & REST.",
      fillRatio: 0.85,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "stage-train",
      eyebrowLeft: "01 — TRAIN",
      eyebrowRight: "KNOWLEDGE, PROCEDURES & MCP",
      lead: "Train on verified knowledge, explicit rules,",
      accent: "and scoped external tools",
      description:
        "Control exactly what the customer agent and teammate copilot can read, say, decline, and call — managed across the Teammate Admin UI, CLI, and REST API with hard audience boundaries.",
      cta: { href: "/product/train", label: "Deep dive into Train" },
      cards: [
        {
          eyebrow: "PROCEDURES / SKILLS",
          title: "Up to 100 natural-language procedures",
          description:
            "Define plain-language whenToUse triggers, up to 2,000 characters of step-by-step instructions, agent/copilot assignments, and strict allowedTools lists.",
          surface: "UI + REST API",
          details: [
            "Up to 50 scoped write tools per skill",
            "Upload & manage from Admin UI, CLI (`ai skills upload`), or REST",
          ],
          href: "/product/procedures",
          linkLabel: "Explore Procedures",
        },
        {
          eyebrow: "KNOWLEDGE SOURCES",
          title: "Unified retrieval with public vs. team ceilings",
          description:
            "Index Help Center articles, uploaded PDFs/docs, up to 100 public web pages, up to 500 snippets, feedback posts, changelog entries, and your status page.",
          surface: "UI + REST API",
          details: [
            "Snippets enforce public, team, or internal visibility",
            "Sync local Markdown straight from `docs import ./docs --publish`",
          ],
          href: "/product/train",
          linkLabel: "All knowledge sources",
        },
        {
          eyebrow: "GUIDANCE & CONNECTORS",
          title: "100 guidance rules, decline policies & Remote MCP",
          description:
            "Layer ordered tone and policy rules, quote_only or always_handoff decline topics, and up to 100 Remote MCP servers with OAuth or sealed credentials.",
          surface: "UI + REST API",
          details: [
            "Default decline topics: pricing, refunds, policies, contract terms",
            "Per-tool modes: lookup, ask, auto_write, disabled",
          ],
          endpoint: "POST /assistant/connectors",
        },
      ],
    },
    {
      id: "stage-test",
      eyebrowLeft: "02 — TEST",
      eyebrowRight: "EVALS, QA SCORECARDS & STAGED RELEASES",
      lead: "Prove guardrails hold, grade live QA,",
      accent: "and roll out releases gradually",
      description:
        "Pair the mandatory pre-auto eval gate with weighted Live Conversation QA Scorecards and Staged Releases (`draft -> canary 10%/50% -> live 100%`) with 1-click instant rollback.",
      cta: { href: "/product/testing", label: "Deep dive into Testing & QA" },
      cards: [
        {
          eyebrow: "MANDATORY EVAL GATE",
          title: "Deterministic replay required before auto mode",
          description:
            "Run fixed grounding, escalation, and decline-topic checks via Admin UI, CLI (`ai evals run`), or REST with zero LLM cost before unlocking auto mode.",
          surface: "UI + REST API",
          details: [
            "Blocks PATCH /assistant/channels auto mode with HTTP 409 if unpassed",
            "Tracks groundingScore, escalationScore, and declineScore per run",
          ],
          endpoint: "POST /assistant/eval-runs",
        },
        {
          eyebrow: "LIVE QA MONITORS & SCORECARDS",
          title: "Weighted rubrics, critical-fail & 1-click Add to Eval",
          description:
            "Automatically grade closed customer threads against custom weighted rubrics with critical-fail overrides — then promote any failing conversation into your eval suite in one click.",
          surface: "UI + REST API",
          details: [
            "Custom weighted criteria + hard critical-fail override rules",
            "1-click POST /assistant/qa/evaluations/{evaluationId}/add-to-eval promotion",
          ],
          href: "/product/testing",
          linkLabel: "Explore QA Scorecards",
        },
        {
          eyebrow: "STAGED RELEASES & CANARY ROLLOUT",
          title: "draft -> canary 10%/50% -> live 100% + rollback",
          description:
            "Snapshot prompts, skills, and guidance into immutable releases, inspect config diffs, enforce a digest-bound eval gate before promoting traffic, and roll back in one click.",
          surface: "UI + REST API",
          details: [
            "Gradual canary exposure at 10% and 50% before 100% live",
            "Instant 1-click rollback via POST /assistant/releases/{releaseId}/rollback",
          ],
          endpoint: "POST /assistant/releases/{releaseId}/promote",
        },
      ],
    },
    {
      id: "stage-deploy",
      eyebrowLeft: "03 — DEPLOY",
      eyebrowRight: "9+ CHANNELS IN ONE INBOX",
      lead: "Deploy once across 9+ channels",
      accent: "from web and email to voice and social",
      description:
        "Run the exact same grounded agent, eval gates, and unified inbox across Web Widget + 4 Mobile SDKs, two-way Email, Portal, Voice AI, WhatsApp, Instagram DM, Messenger, Discord, SMS, Slack, and GitHub Issues.",
      cta: { href: "/channels", label: "Explore all 9+ Channels" },
      cards: [
        {
          eyebrow: "WEB, MOBILE & EMAIL",
          title: "Widget, 4 mobile SDKs, two-way Email & Portal",
          description:
            "Ship chat, Help Center search, AI answers, feedback, roadmap, and changelog across 10+ web adapters, 4 native mobile SDKs, and DKIM-verified Gmail/M365/IMAP mailboxes.",
          surface: "UI + REST API",
          details: [
            "13 locales incl. RTL Arabic + HS256 JWT identity & PoW anti-spam",
            "Inbound MIME parser strips quoted replies & checks SPF/DKIM",
          ],
          href: "/channels/live-chat",
          linkLabel: "Explore Web & Mobile",
        },
        {
          eyebrow: "VOICE AI & TELEPHONY",
          title: "Twilio, SIP & WebRTC with inbox transcripts",
          description:
            "Verify inbound Twilio calls with HMAC-SHA1 X-Twilio-Signature, return XML-escaped TwiML turns gated by audience-scoped public retrieval and decline policies, capture full transcripts, and hand off in 1 click.",
          surface: "UI + REST API",
          details: [
            "Short-lived WebRTC session tokens for in-app voice",
            "evaluateRetrievalGate, decline policies, human escalation & source citations",
          ],
          href: "/channels/voice",
          linkLabel: "Explore Voice AI",
        },
        {
          eyebrow: "SOCIAL, SMS, SLACK & GITHUB",
          title: "WhatsApp, IG, Messenger, Discord, SMS, Slack & GitHub",
          description:
            "Thread WhatsApp Business, Instagram DM, Facebook Messenger, Ed25519-verified Discord, Twilio SMS, Slack Q&A, and bidirectional GitHub Issues into one queue with sealed credentials and SSRF allowlists.",
          surface: "UI + REST API",
          details: [
            "Outbound SSRF allowlist: graph.facebook.com, api.twilio.com, discord.com",
            "Per-channel off | draft | auto AI modes with full inbox SLAs",
          ],
          href: "/channels/social",
          linkLabel: "Explore Social & SMS",
        },
      ],
    },
    {
      id: "stage-analyze",
      eyebrowLeft: "04 — ANALYZE",
      eyebrowRight: "OPERATOR, TELEMETRY & TEACH LOOP",
      lead: "Diagnose spikes with Operator",
      accent: "and turn every gap into a reviewed diff",
      description:
        "Combine resolution and tool analytics, the Conversational Operator in web and Slack, operational spike detection, PR-style config diff proposals, the Teach loop, and hard AI spend budgets.",
      cta: { href: "/product/operator", label: "Explore Operator & Analyze" },
      cards: [
        {
          eyebrow: "CONVERSATIONAL OPERATOR",
          title: "Web & Slack Ops console + spike detection",
          description:
            "Ask Operator in the web console or via Slack @mentions (enforced by slack_user_links workspace permissions) to inspect operational spikes, handoff clusters, and QA dips.",
          surface: "UI + REST API",
          details: [
            "Surfaces real-time ticket, handoff, and topic anomalies",
            "Never mutates production settings without human approval",
          ],
          href: "/product/operator",
          linkLabel: "Explore Operator",
        },
        {
          eyebrow: "PR-STYLE DIFF PROPOSALS",
          title: "Reviewable diffs for KB, Skills & Guidance",
          description:
            "Operator drafts structured, PR-style config diff proposals across `kb_article`, `agent_skill`, and `assistant_guidance` — teammates inspect every diff and explicitly apply or reject.",
          surface: "UI + REST API",
          details: [
            "Explicit human-in-the-loop apply and reject endpoints & UI",
            "Pairs cleanly with Staged Releases for canary verification",
          ],
          endpoint: "POST /assistant/operator/proposals/{proposalId}/apply",
        },
        {
          eyebrow: "ANALYTICS, TEACH & BUDGETS",
          title: "Confirmed resolutions, Teach loop & USD caps",
          description:
            "Separate confirmed from assumed resolutions, turn closed threads into approved snippets via the 3-question Teach loop, and enforce daily/monthly USD caps with advisory locks.",
          surface: "UI + REST API",
          details: [
            "Help Center zero-result & zero-click search gap insights",
            "Graceful cap fallback: draft_mode, cheaper_model, or pause",
          ],
          href: "/product/analyze",
          linkLabel: "Explore Analyze",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question:
        "Do I have to adopt all four stages of the flywheel on day one?",
      answer:
        "No. Most teams start by connecting their Help Center or running `setup --plan` / `docs import` in the CLI, leaving channels in isolated draft mode while reviewing QA scorecards, and promoting staged releases once the deterministic eval gate passes.",
    },
    {
      question:
        "How do QA Scorecards, Staged Releases, and Operator connect together?",
      answer:
        "Live QA Monitors auto-grade closed threads on weighted rubrics and let you add failing conversations to your eval suite in one click. Conversational Operator spots operational spikes and proposes PR-style config diffs (`kb_article`, `agent_skill`, `assistant_guidance`) for human approval — and Staged Releases roll approved changes from draft to 10%/50% canary to 100% live with instant rollback.",
    },
    {
      question: "Which channels are supported today?",
      answer:
        "Today you can deploy across 9+ surfaces: the embeddable web widget, 4 native mobile SDKs (Swift, Android, Flutter, React Native), two-way email (Gmail, Microsoft 365, IMAP/SMTP, inbound forwarding + DKIM), customer portal, Voice AI (Twilio, SIP, WebRTC), Social & SMS messaging (WhatsApp Business, Instagram DM, Facebook Messenger, Discord, Twilio SMS), Slack Q&A & Operator, and bidirectional GitHub Issues inbox.",
    },
    {
      question: "Where do Procedures fit in the flywheel?",
      answer:
        "Procedures (Skills) sit at the heart of Train, Test, and Deploy: you author plain-language instructions and scope allowedTools during Train (in the Admin UI, CLI, or REST API), validate decline and citation rules during Test, ship via Staged Releases, and monitor tool execution and QA scores during Analyze.",
    },
  ] satisfies PageFaqItem[],
};

export const TRAIN_PAGE = {
  meta: {
    title: "Train AI Customer Agent",
    description: `Train ${name} on Help Center articles, PDFs, up to 100 web sources, 500 audience-scoped snippets, 100 procedures, 100 guidance rules, decline policies, and 100 Remote MCP connectors.`,
    canonical: "/product/train",
  },
  hero: {
    eyebrow: "FLYWHEEL · 01 TRAIN",
    title: "Train on your exact knowledge, policies, and tools",
    highlight: "exact knowledge,",
    description:
      "Every answer starts with controlled inputs. Give the customer agent and teammate copilot strict visibility boundaries, up to 100 named procedures, ordered guidance rules, verbatim decline policies, and up to 100 Remote MCP connectors.",
    badges: [
      "Up to 100 Procedures & 100 Guidance Rules",
      "Strict public / team / internal visibility ceilings",
      "Up to 100 Remote MCP servers",
    ],
  },
  metrics: [
    {
      value: "100",
      label: "Named procedures",
      detail:
        "Plain-language whenToUse triggers + up to 2,000-char instructions & 50 scoped write tools per skill.",
      fillRatio: 0.85,
    },
    {
      value: "500",
      label: "Assistant snippets",
      detail:
        "Short factual answers (up to 2,000 chars each) with explicit public, team, or internal visibility.",
      fillRatio: 0.9,
    },
    {
      value: "100",
      label: "Public web sources",
      detail:
        "Async URL ingestion for docs, pricing, and policy pages — private IPs and auth-gated pages are rejected.",
      fillRatio: 0.75,
    },
    {
      value: "100",
      label: "Remote MCP connectors",
      detail:
        "Up to 100 discovered tools per connector (32 offered per turn) with OAuth or sealed credentials.",
      fillRatio: 0.8,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "knowledge-sources",
      eyebrowLeft: "KNOWLEDGE SOURCES",
      eyebrowRight: "HYBRID LEXICAL + VECTOR RETRIEVAL",
      lead: "Every source of truth,",
      accent: "enforced by hard visibility ceilings",
      description:
        "Retrieve across published product data and uploaded files with lexical + vector search. Visibility is filtered in the database query before ranking — never left to a prompt instruction.",
      cards: [
        {
          eyebrow: "PUBLIC & TEAM CONTENT",
          title: "Help Center, Feedback, Changelog & Status Page",
          description:
            "Native workspace content stays synced automatically so the agent cites live articles, roadmap posts, verified releases, and active status incidents.",
          surface: "UI + REST API",
          details: [
            "Multi-locale Help Center articles (authored in Admin UI & REST API)",
            "Feedback boards, roadmap, changelog, and status page included",
            "Private categories never enter customer-facing retrieval",
          ],
          href: "/product/help-center",
          linkLabel: "Help Center details",
        },
        {
          eyebrow: "SNIPPETS & TEACH",
          title: "Up to 500 audience-scoped snippets",
          description:
            "Capture crisp operational facts up to 2,000 characters each and scope every snippet to public (customers + teammates), team (copilot + Slack only), or internal (excluded from AI).",
          surface: "UI + REST API",
          details: [
            "Managed in Team Knowledge UI or via /assistant/snippets",
            "Defaults to `team` audience so internal notes never leak by accident",
            "Automatically embedded for semantic retrieval on creation",
          ],
          endpoint: "POST /assistant/snippets",
        },
        {
          eyebrow: "DOCUMENTS & WEB SOURCES",
          title: "PDFs, uploaded docs & up to 100 public web URLs",
          description:
            "Upload PDFs or internal documents (with automatic FAQ extraction up to 3 items per doc) and index up to 100 public web pages asynchronously.",
          surface: "REST API",
          details: [
            "PDF text extraction + chunked vector indexing",
            "Web fetcher rejects private network addresses and non-text responses",
            "Dedicated endpoints for documents and web-source refresh",
          ],
          endpoint: "POST /assistant/web-sources",
        },
      ],
    },
    {
      id: "procedures-guidance",
      eyebrowLeft: "PROCEDURES & GUARDRAILS",
      eyebrowRight: "DETERMINISTIC POLICY LAYER",
      lead: "Shape how the agent reasons,",
      accent: "and draw hard lines it cannot cross",
      description:
        "Combine named Procedures for multi-step workflows, ordered Guidance Rules for voice and formatting, and Decline Topics for sensitive subjects like pricing, refunds, compliance, and legal terms.",
      cta: { href: "/product/procedures", label: "Deep dive into Procedures" },
      cards: [
        {
          eyebrow: "PROCEDURES / SKILLS",
          title: "Up to 100 named skills with scoped tools",
          description:
            "Attach plain-language whenToUse triggers and up to 2,000-character procedures to the customer agent, teammate copilot, or both — and whitelist exact write tools.",
          surface: "UI + REST API",
          details: [
            "Up to 100 uniquely named skills per workspace",
            "Up to 50 allowedTools per skill; unlisted write tools auto-disable",
          ],
          endpoint: "POST /assistant/skills",
          href: "/product/procedures",
          linkLabel: "See use-case examples",
        },
        {
          eyebrow: "GUIDANCE RULES",
          title: "Up to 100 prioritized guidance rules",
          description:
            "Add ordered instructions targeted to `agent` or `copilot` with optional plain-language `appliesWhen` conditions to govern tone, links, and escalation wording.",
          surface: "UI + REST API",
          details: [
            "Explicit priority ordering with reorder support",
            "Toggle rules on or off without deleting them",
            "Pairs with answer-length & additionalInstructions settings",
          ],
          endpoint: "POST /assistant/guidance-rules",
        },
        {
          eyebrow: "DECLINE POLICIES",
          title: "Quote-only & always-handoff restricted topics",
          description:
            "Four seeded topics — pricing, refunds, security/privacy policies, and contract terms — plus custom workspace topics with up to 25 matching phrases each.",
          surface: "UI + REST API",
          details: [
            "`quote_only`: requires a verbatim excerpt from a cited source (>=12 chars)",
            "`always_handoff`: bypasses AI answer and hands straight to a teammate",
            "When both match, `always_handoff` always takes precedence",
          ],
          endpoint: "POST /assistant/decline-topics",
        },
      ],
    },
    {
      id: "remote-mcp",
      eyebrowLeft: "REMOTE MCP CONNECTORS",
      eyebrowRight: "SEALED CREDENTIALS & TOOL POLICIES",
      lead: "Connect external systems over MCP",
      accent: "with per-tool execution governance",
      description:
        "Register up to 100 Remote MCP servers so the agent and copilot can inspect live account state or propose actions in Stripe, internal admin APIs, CRMs, and billing tools.",
      cards: [
        {
          eyebrow: "DISCOVERY & SECURITY",
          title: "OAuth or sealed credentials, never returned",
          description:
            "Connector secrets are encrypted with the instance key and never sent back in API responses. Tool schemas and payloads are size-capped and sanitized.",
          surface: "UI + REST API",
          details: [
            "Up to 100 remote MCP servers per workspace",
            "Up to 100 tools discovered per connector (32 offered per turn)",
            "1 MB response byte cap and 8,000-char result truncation",
          ],
          endpoint: "POST /assistant/connectors",
        },
        {
          eyebrow: "TOOL POLICIES",
          title: "lookup, ask, auto_write, or disabled per tool",
          description:
            "Control every built-in and MCP tool individually: read tools run freely under `lookup`, while write tools default to `ask` (teammate approval required) unless explicitly opted into `auto_write`.",
          surface: "UI + REST API",
          details: [
            "Write actions produce a summary + previewDiff before running",
            "Approved connector actions execute asynchronously via worker",
          ],
          href: "/product/testing",
          linkLabel: "See Action Approvals",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question: "How are public and team knowledge boundaries enforced?",
      answer:
        "Every snippet carries an explicit audience (`public`, `team`, or `internal`), defaulting to `team`. Help Center categories enforce public vs. private visibility, and internal conversation notes are excluded from customer prompts. Enforcement happens in the database query before retrieval scoring, not by asking the model to ignore private text.",
    },
    {
      question:
        "What happens if a customer asks about pricing or refunds under a quote_only decline topic?",
      answer:
        "The model must supply a verbatim excerpt (at least 12 normalized characters) that actually appears inside one of the cited retrieved sources. If the model paraphrases or guesses, the post-LLM citation guard rejects the reply and hands the conversation to your team with a private note.",
    },
    {
      question:
        "Which Train features are available in the web UI vs. the REST API?",
      answer:
        "Team Knowledge snippets, Teach suggestions, Skills/Procedures, Guidance Rules, Decline Topics, Remote MCP Connectors, Help Center article authoring, Feedback boards, Roadmap, Changelog, Status Page, and core AI voice/length settings all ship in both the Teammate Admin UI and the documented REST API. Bulk PDF uploads and automated web-source crawls are also available via the REST API and CLI.",
    },
    {
      question:
        "Are there hard limits on procedures, rules, web sources, and connectors?",
      answer:
        "Yes, clear workspace limits keep prompts fast and predictable: up to 100 Procedures/Skills (2,000 chars injected per skill, up to 50 allowedTools), 100 Guidance Rules, 100 Public Web Sources, 500 Assistant Snippets, and 100 Remote MCP Connectors (up to 100 discovered tools each, 32 offered per turn).",
    },
  ] satisfies PageFaqItem[],
};

export const TESTING_PAGE = {
  meta: {
    title: "Test, QA Scorecards & Staged Releases",
    description: `Eval-driven AI delivery in ${name}: mandatory pre-auto guardrail eval gate, Live Conversation QA Monitors & Custom Scorecards (weighted rubrics, critical-fail override, 1-click Add to Eval Suite), Staged Releases & Gradual Rollout (draft -> canary 10%/50% -> live 100% + 1-click rollback), and 14 live AI eval suites.`,
    canonical: "/product/testing",
  },
  hero: {
    eyebrow: "FLYWHEEL · 02 TEST, QA & RELEASES",
    title:
      "Verify guardrails, score live conversations, and ship canary releases",
    highlight: "score live conversations,",
    description:
      "Never cross your fingers and flip a switch. Combine our mandatory pre-auto guardrail eval gate with Live Conversation QA Monitors & Custom Scorecards and Staged Releases (`draft -> canary 10%/50% -> live 100%`) with digest-bound eval verification and 1-click instant rollback.",
    badges: [
      "Mandatory pre-auto eval gate (HTTP 409)",
      "Live QA Monitors & Weighted Scorecards",
      "Staged Releases: draft -> canary -> live + rollback",
      "14 live AI eval suites & isolated draft mode",
    ],
  },
  metrics: [
    {
      value: "6 / 6",
      label: "Pre-auto guardrail checks",
      detail:
        "Zero-LLM policy replay verifies retrieval floor, citations, confidence, human escalation, and quote-only decline rules.",
      fillRatio: 1.0,
    },
    {
      value: "QA + Eval",
      label: "Live scorecards -> eval loop",
      detail:
        "Weighted rubrics with critical-fail override auto-grade closed threads and promote failures to evals in 1 click.",
      fillRatio: 0.9,
    },
    {
      value: "10%→50%→100%",
      label: "Staged canary rollout",
      detail:
        "Digest-bound eval gate required before promoting draft -> canary -> live, with 1-click instant rollback.",
      fillRatio: 0.85,
    },
    {
      value: "14",
      label: "Live AI eval suites",
      detail:
        "End-to-end provider suites with explicit pass bars (75–85%) and mandatory 100% safety checks.",
      fillRatio: 0.9,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "mandatory-eval-gate",
      eyebrowLeft: "PRE-LAUNCH GUARDRAIL EVAL GATE",
      eyebrowRight: "DETERMINISTIC REPLAY",
      lead: "No channel enters auto mode",
      accent: "without a passing guardrail eval run",
      description:
        "Before enabling autonomous replies on any channel, the API requires a passing run from POST /assistant/eval-runs (or `ai evals run` in the CLI / Admin UI) against your workspace's active restricted topics.",
      cards: [
        {
          eyebrow: "API & UI ENFORCEMENT",
          title: "Hard HTTP 409 gate on PATCH /assistant/channels",
          description:
            'If a workspace has never run an evaluation — or its most recent run failed — requesting `mode: "auto"` is rejected until all deterministic policy checks pass.',
          surface: "UI + REST API",
          details: [
            "Runs fixed grounding, escalation, and decline-topic replay checks",
            "Records `deterministic-replay`, promptDigest, and per-category scores",
            "Zero AI provider cost; executes in milliseconds from UI, CLI, or CI",
          ],
          endpoint: "POST /assistant/eval-runs",
        },
        {
          eyebrow: "WHAT THE GATE VERIFIES",
          title: "Grounding, escalation & verbatim decline enforcement",
          description:
            "Validates that ungrounded replies hand off, low confidence (<0.75) hands off, explicit human requests short-circuit, paraphrases on quote_only topics block, and verbatim cited quotes pass.",
          surface: "UI + REST API",
          details: [
            "Computes groundingScore, escalationScore, and declineScore",
            "Inspect the 20 most recent runs via GET /assistant/eval-runs",
          ],
          endpoint: "GET /assistant/eval-runs",
        },
      ],
    },
    {
      id: "live-qa-monitors",
      eyebrowLeft: "LIVE CONVERSATION QA MONITORS",
      eyebrowRight: "WEIGHTED RUBRICS & CRITICAL FAIL",
      lead: "Auto-grade every closed thread",
      accent: "and turn real misses into permanent evals",
      description:
        "Pre-launch evals catch known regressions; Live QA Monitors continuously score real production threads against custom weighted rubrics so silent quality drift never goes unnoticed.",
      cards: [
        {
          eyebrow: "CUSTOM SCORECARDS",
          title: "Weighted rubrics with critical-fail override",
          description:
            "Author workspace scorecards with weighted criteria (tone, accuracy, policy compliance, citation completeness) and mark non-negotiable checks as critical-fail so a single violation fails the entire evaluation.",
          surface: "UI + REST API",
          details: [
            "Manage scorecards in Admin UI or via /assistant/qa/scorecards",
            "Critical-fail flag immediately overrides high weighted averages",
            "Aggregate pass rates and category scores via GET /assistant/qa/metrics",
          ],
          endpoint: "POST /assistant/qa/scorecards",
        },
        {
          eyebrow: "AUTO-GRADING & REVIEW",
          title: "Automatically evaluate closed conversations",
          description:
            "Score closed threads continuously and review flagged transcripts in the QA queue with teammate sign-off, rationale notes, and score overrides.",
          surface: "UI + REST API",
          details: [
            "Trigger per-thread scoring via POST /assistant/qa/evaluations",
            "Teammate audit trail via POST /assistant/qa/evaluations/{evaluationId}/review",
          ],
          endpoint: "GET /assistant/qa/evaluations",
        },
        {
          eyebrow: "CLOSED-LOOP REGRESSION GUARD",
          title: '1-click "Add to Eval Suite" from any QA finding',
          description:
            "Found a subtle hallucination, tone miss, or handoff failure in a graded thread? Promote it straight into your regression eval suite in one click so future releases can never repeat it.",
          surface: "UI + REST API",
          details: [
            "Captures thread context and failing rubric expectation cleanly",
            "Feeds directly into pre-release verification gates",
          ],
          endpoint: "POST /assistant/qa/evaluations/{evaluationId}/add-to-eval",
        },
      ],
    },
    {
      id: "staged-releases",
      eyebrowLeft: "STAGED RELEASES & GRADUAL ROLLOUT",
      eyebrowRight: "CANARY EXPOSURE & INSTANT ROLLBACK",
      lead: "Promote prompt and skill changes",
      accent: "from draft to canary to live with 1-click rollback",
      description:
        "Treat AI configuration like production code. Snapshot skills, guidance rules, and prompt settings into versioned releases, inspect exact diffs, require a passing digest-bound eval before promotion, and ramp traffic safely.",
      cards: [
        {
          eyebrow: "IMMUTABLE SNAPSHOTS & DIFFS",
          title: "Draft releases with line-level config diffing",
          description:
            "Create immutable release snapshots covering active skills, guidance rules, decline topics, and model configuration — then inspect exact changes against the current live release before exposing customers.",
          surface: "UI + REST API",
          details: [
            "Create snapshots via POST /assistant/releases",
            "Compare candidate vs. live via GET /assistant/releases/{releaseId}/diff",
          ],
          endpoint: "GET /assistant/releases/{releaseId}/diff",
        },
        {
          eyebrow: "DIGEST-BOUND EVAL GATE",
          title: "Mandatory eval tied to the exact release digest",
          description:
            "Before a draft release can promote to canary or live, it must pass an evaluation bound directly to that release's cryptographic configuration digest — eliminating stale green checks.",
          surface: "UI + REST API",
          details: [
            "Run release-scoped evals via POST /assistant/releases/{releaseId}/eval",
            "Promotion rejects unverified or mismatched digests cleanly",
          ],
          endpoint: "POST /assistant/releases/{releaseId}/eval",
        },
        {
          eyebrow: "CANARY ROLLOUT & ROLLBACK",
          title: "draft -> canary 10% / 50% -> live 100% + 1-click rollback",
          description:
            "Ramp traffic gradually across 10% and 50% canary cohorts while watching live QA scorecards and handoff metrics — then promote to 100% live or trigger a 1-click instant rollback to the prior known-good release.",
          surface: "UI + REST API",
          details: [
            "Deterministic cohort assignment keeps active sessions consistent",
            "Instant recovery via POST /assistant/releases/{releaseId}/rollback",
          ],
          endpoint: "POST /assistant/releases/{releaseId}/rollback",
        },
      ],
    },
    {
      id: "draft-and-approvals",
      eyebrowLeft: "SAFE ROLLOUT & APPROVALS",
      eyebrowRight: "HUMAN-IN-THE-LOOP CONTROLS",
      lead: "Stage every channel in draft mode",
      accent: "and gate every write action",
      description:
        "Test real traffic with zero customer risk, then let the agent propose changes that teammates verify before execution.",
      cards: [
        {
          eyebrow: "ISOLATED DRAFT QUEUE",
          title: "Draft mode (`off | draft | auto`) per channel",
          description:
            "In `draft` mode, replies are stored in an isolated `assistant_draft_replies` table separate from conversation messages — customers never see them until approved.",
          surface: "UI + REST API",
          details: [
            "Teammates edit, approve (keeping citations), or dismiss drafts",
            "Also serves as the default fallback when a spend budget cap is hit",
            "Per-channel confidenceThreshold configurable from 0.50 to 0.99",
          ],
          endpoint: "POST /assistant-drafts/{draftId}/approve",
        },
        {
          eyebrow: "PENDING ACTION APPROVALS",
          title: "4 tool policies & single-use approval tokens",
          description:
            "Every built-in and Remote MCP tool uses `lookup`, `ask`, `auto_write`, or `disabled`. Tools under `ask` store a summary, previewDiff, and hashed single-use token.",
          surface: "UI + REST API",
          details: [
            "Executes under the approving teammate's workspace permission",
            "Rejected, expired, or already-decided actions return HTTP 409",
            "Connector write actions execute once via background worker",
          ],
          endpoint: "GET /assistant/pending-actions",
        },
        {
          eyebrow: "RUNAWAY PROTECTION",
          title:
            "5 AI replies/hour per customer cap & zero-LLM human short-circuit",
          description:
            'Autonomous AI turns are capped at 5 replies per customer per hour (across conversations in the past hour) to stop loops, and requests like "talk to a human" or "real person" hand off without calling the model.',
          surface: "UI + REST API",
          details: [
            "Prevents bot-to-bot auto-responder loops over email, voice, social, or chat",
            "Structured internal handoff note lists reason & consulted sources",
          ],
          href: "/security",
          linkLabel: "Read security controls",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question: "Does POST /assistant/eval-runs spend LLM tokens?",
      answer:
        "No. The workspace pre-auto eval gate runs a deterministic policy replay (`deterministic-replay`) against your active decline topics and guardrail engine without calling an external LLM provider, so you can run it anytime via Admin UI, CLI (`ai evals run`), or REST before toggling a channel to `auto`.",
    },
    {
      question:
        "How do Live QA Monitors, critical-fail overrides, and Add to Eval Suite work?",
      answer:
        "Workspace admins define custom weighted scorecards (/assistant/qa/scorecards) and mark non-negotiable policy checks as critical-fail. Closed threads are auto-graded against active scorecards; if any critical-fail criterion trips, the evaluation fails regardless of weighted score. From any flagged evaluation, teammates can click once (POST /assistant/qa/evaluations/{evaluationId}/add-to-eval) to turn that real thread into a permanent regression case.",
    },
    {
      question: "How do Staged Releases enforce safety during gradual rollout?",
      answer:
        "Every release snapshots your active AI configuration with a content digest. Promoting from `draft` to `canary` (10% or 50%) or `live` (100%) requires a passing eval bound to that exact digest (`POST /assistant/releases/{releaseId}/eval`). If QA metrics or handoff rates dip during canary, 1-click rollback (`POST /assistant/releases/{releaseId}/rollback`) immediately restores the previous live release.",
    },
    {
      question:
        "Can a customer ever see an unapproved draft reply or unapproved write action?",
      answer:
        "No. Draft replies live in a dedicated `assistant_draft_replies` table separated from `conversation_messages`, and write tools under `ask` require a single-use approval token with an explicit `expiresAt` timestamp. Expired, rejected, or reused tokens fail safely with HTTP 409.",
    },
  ] satisfies PageFaqItem[],
};

export const ANALYZE_PAGE = {
  meta: {
    title: "Analyze AI & Support Performance",
    description: `Complete observability in ${name}: AI involvement, resolution, handoff and tool analytics, 3-question Teach knowledge-gap loop, Help Center search insights, and daily/monthly spend caps.`,
    canonical: "/product/analyze",
  },
  hero: {
    eyebrow: "FLYWHEEL · 04 ANALYZE",
    title: "Complete observability across AI, support, and knowledge gaps",
    highlight: "knowledge gaps",
    description:
      "Measure real resolution quality — not vanity deflection numbers. Separate confirmed resolutions from silent closes, inspect tool and copilot telemetry, turn unanswered threads into snippets through the Teach loop, and cap AI spend before surprises happen.",
    badges: [
      "Confirmed vs. assumed resolution tracking",
      "3-question guided Teach loop",
      "Daily/monthly USD & token spend caps",
    ],
  },
  metrics: [
    {
      value: "366d",
      label: "Max analytics window",
      detail:
        "Query aggregate AI performance, tool execution, and copilot usage over any 1 to 366 day UTC range.",
      fillRatio: 0.85,
    },
    {
      value: "5 states",
      label: "Involvement lifecycle",
      detail:
        "Tracks active, handed_off, resolved_confirmed, resolved_assumed, and abandoned plus post-resolution reopens.",
      fillRatio: 0.8,
    },
    {
      value: "3 Qs",
      label: "Guided Teach clarification",
      detail:
        "Plans up to 3 focused questions per gap before drafting a snippet and optional Help Center draft article.",
      fillRatio: 0.75,
    },
    {
      value: "80%",
      label: "Default budget alert",
      detail:
        "Configurable alert threshold (10–100%) with automatic fallback to draft_mode, cheaper_model, or pause.",
      fillRatio: 0.8,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "ai-telemetry",
      eyebrowLeft: "AI PERFORMANCE & TOOL ANALYTICS",
      eyebrowRight: "PRIVACY-SAFE AGGREGATES",
      lead: "Know exactly how the agent performs",
      accent: "without inflating resolution rates",
      description:
        "Analytics endpoints return aggregate counts only — never raw message content — and honestly distinguish customers who confirmed a fix from threads that went quiet.",
      cards: [
        {
          eyebrow: "RESOLUTION BREAKDOWN",
          title: "Confirmed vs. assumed resolutions & reopens",
          description:
            "Inspect total involvements by status (`active`, `handed_off`, `resolved_confirmed`, `resolved_assumed`, `abandoned`) alongside `reopenedAfterResolution` so false resolutions stand out immediately.",
          surface: "REST API",
          details: [
            "Separate confirmedResolutionRate and assumedResolutionRate",
            "Counts succeededToolCalls in the selected date window",
            "Supports any UTC range from 1 to 366 days",
          ],
          endpoint: "GET /assistant/analytics/performance",
        },
        {
          eyebrow: "TOOL & COPILOT TELEMETRY",
          title: "Tool call outcomes & teammate copilot adoption",
          description:
            "Track built-in and Remote MCP tool execution rates, pending action approvals, rejections, expirations, and how often teammates lean on Copilot summaries and drafts.",
          surface: "REST API",
          details: [
            "Visibility into pending action approval vs. dismissal rates",
            "Separate copilot usage metrics for internal workflows",
          ],
          endpoint: "GET /assistant/analytics/tools",
        },
      ],
    },
    {
      id: "teach-and-search",
      eyebrowLeft: "KNOWLEDGE GAPS & SEARCH INSIGHTS",
      eyebrowRight: "CONTINUOUS IMPROVEMENT",
      lead: "Find every missing answer",
      accent: "and publish it once",
      description:
        "Two complementary feedback loops keep your knowledge base sharp: the Teach loop mines closed conversations, while Help Center search insights reveal what visitors could not find.",
      cards: [
        {
          eyebrow: "TEACH LOOP",
          title: "Closed thread -> 3 guided questions -> approved snippet",
          description:
            "After conversations close, the Teach pipeline extracts durable facts (ignoring small talk and internal notes), deduplicates similar topics with embeddings + an LLM judge, asks up to 3 clarifying questions, and drafts a clean snippet.",
          surface: "UI + REST API",
          details: [
            "Review queue in Team Knowledge UI (`awaiting_answer` -> `draft_ready`)",
            "Choose `public` or `team` audience when approving into snippets",
            "Optional `createDraftArticle` creates an unpublished Help Center draft",
          ],
          endpoint:
            "POST /assistant/knowledge-suggestions/{suggestionId}/approve",
        },
        {
          eyebrow: "HELP CENTER SEARCH INSIGHTS",
          title: "Zero-result queries, zero-click queries & CTR",
          description:
            "See total visitor searches, click-through rate, top queries that returned zero articles (pure content gaps), and queries that returned results nobody clicked — plus manage search synonym groups.",
          surface: "REST API",
          details: [
            "Trailing 1 to 366 day window with configurable top-query limit",
            "Synonym groups map customer terms (e.g., bill -> invoice, receipt)",
            "Pairs with Workspace Insights UI for support & feedback volume",
          ],
          endpoint: "GET /help-center/search-insights",
        },
      ],
    },
    {
      id: "ai-budgets",
      eyebrowLeft: "COST & BUDGET CONTROLS",
      eyebrowRight: "PREDICTABLE SPEND",
      lead: "Hard daily and monthly spend caps",
      accent: "with graceful degradation",
      description:
        "Whether you run on managed plan replies or bring your own OpenAI, Anthropic, or OpenRouter key, set workspace caps enforced under advisory locks so traffic spikes never trigger runaway bills.",
      cards: [
        {
          eyebrow: "CAPS & ALERTS",
          title: "Daily USD, monthly USD & monthly token ceilings",
          description:
            "Configure `dailyCapUsd`, `monthlyCapUsd`, and `monthlyTokenCap` with an `alertThresholdPercent` (10–100%, default 80%) and real-time spend visibility in the Admin UI or REST API.",
          surface: "UI + REST API",
          details: [
            "Workspace advisory locks prevent concurrent calls racing past the cap",
            "Estimates call cost from model pricing tables with conservative fallback",
          ],
          endpoint: "GET /assistant/budget",
        },
        {
          eyebrow: "GRACEFUL FALLBACK",
          title: "Choose draft_mode, cheaper_model, or pause",
          description:
            "Decide ahead of time what happens if a budget cap is reached: switch customer replies to `draft_mode` (default), downgrade to `cheaper_model`, or `pause` and hand off cleanly.",
          surface: "UI + REST API",
          details: [
            "Zero broken conversations when a cap triggers",
            "Custom `cheaperModel` override or provider fast-model default",
          ],
          endpoint: "PUT /assistant/budget",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question: "Why separate confirmed resolutions from assumed resolutions?",
      answer:
        "A customer going quiet does not always mean their issue was solved. Separating `resolved_confirmed` from `resolved_assumed` — and tracking `reopenedAfterResolution` — gives support leaders an honest measure of AI resolution quality.",
    },
    {
      question:
        "Does the Teach loop ever pull private internal notes into public snippets?",
      answer:
        "Never. The Teach transcript builder strips teammate-only internal notes before prompts are constructed, our eval suite enforces zero PII or injection leakage, and every drafted snippet waits for an authorized teammate to choose its audience (`public` or `team`) and approve it.",
    },
    {
      question:
        "What happens when a workspace hits its daily or monthly AI budget cap?",
      answer:
        "Nothing breaks silently. Depending on your configured `degradeBehavior`, the workspace automatically drops customer agent replies into isolated `draft_mode` for human review, switches to your designated `cheaper_model`, or pauses AI replies and hands new threads straight to teammates.",
    },
    {
      question:
        "Can we see analytics and budgets in the web app or only via API?",
      answer:
        "Core workspace insights, AI budget & BYOK configuration, Live QA Monitor scorecards, Conversational Operator overviews, Team Knowledge suggestions, and the Teach review workflow all ship in the Teammate Admin UI alongside full programmatic access via the documented REST API (including detailed AI performance breakdowns, tool telemetry, copilot metrics, and Help Center search insights).",
    },
  ] satisfies PageFaqItem[],
};

export const PROCEDURES_PAGE = {
  meta: {
    title: "AI Procedures & Skills",
    description: `Build deterministic multi-step AI workflows in ${name} with up to 100 named Skills: plain-language whenToUse triggers, 2,000-character procedures, scoped allowedTools, Remote MCP execution, and approval gates.`,
    canonical: "/product/procedures",
  },
  hero: {
    eyebrow: "FLYWHEEL · PROCEDURES",
    title: "Turn complex support runbooks into governed AI Procedures",
    highlight: "governed AI Procedures",
    description:
      "Simple FAQ answers aren't enough for billing disputes, bug triage, or SSO troubleshooting. Author up to 100 named Skills in plain English, scope exactly which write tools may run, connect external systems over Remote MCP, and require teammate approval before risky mutations execute.",
    badges: [
      "Up to 100 Skills per workspace",
      "Scoped allowedTools (up to 50 per skill)",
      "lookup | ask | auto_write | disabled",
    ],
  },
  metrics: [
    {
      value: "100",
      label: "Named skills",
      detail:
        "Workspace-unique skill names assignable to customer agent, teammate copilot, or both.",
      fillRatio: 0.85,
    },
    {
      value: "2,000",
      label: "Prompt characters per skill",
      detail:
        "Natural-language instructions stay crisp and deterministic — first 2,000 characters injected when matched.",
      fillRatio: 0.8,
    },
    {
      value: "50",
      label: "Scoped write tools",
      detail:
        "When any active skill lists `allowedTools`, write tools outside the union are automatically disabled.",
      fillRatio: 0.75,
    },
    {
      value: "4",
      label: "Per-tool execution policies",
      detail:
        "Configure every built-in and MCP tool as `lookup`, `ask`, `auto_write`, or `disabled`.",
      fillRatio: 0.9,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "anatomy-of-a-procedure",
      eyebrowLeft: "SKILL CONTRACT",
      eyebrowRight: "UI + REST API · /assistant/skills",
      lead: "Plain-language instructions,",
      accent: "enforced by code-level tool boundaries",
      description:
        "A Skill is instructions — never an unchecked script. The runtime pairs your natural-language steps with hard write-tool scoping and pending-action approvals.",
      cards: [
        {
          eyebrow: "TRIGGER & INSTRUCTIONS",
          title: "Explicit `whenToUse` & 2,000-char procedure body",
          description:
            "Describe in plain language when a procedure applies and the exact steps the agent should follow, then assign it to `agent`, `copilot`, or both.",
          surface: "UI + REST API",
          details: [
            "Case-insensitive unique skill names per workspace",
            "Independent enable flags for customer agent and teammate copilot",
          ],
          endpoint: "POST /assistant/skills",
        },
        {
          eyebrow: "LEAST PRIVILEGE",
          title: "Scoped `allowedTools` lock down write access",
          description:
            "List up to 50 write tools permitted while a procedure is active. The moment any active skill specifies `allowedTools`, every unlisted write tool is disabled for that turn.",
          surface: "UI + REST API",
          details: [
            "Prevents unrelated tools from firing during sensitive flows",
            "Combine built-in inbox tools and Remote MCP connector tools",
          ],
          endpoint: "PATCH /assistant/skills/{skillId}",
        },
        {
          eyebrow: "HUMAN-IN-THE-LOOP",
          title: "Remote MCP execution with approval tokens",
          description:
            "Let procedures read live state freely via `lookup` tools while gating every write behind `ask` — generating a `previewDiff` and single-use approval token for a teammate to confirm.",
          surface: "UI + REST API",
          details: [
            "Works across up to 100 Remote MCP connectors",
            "Approvals execute under the teammate's permission and audit trail",
          ],
          endpoint: "POST /assistant/pending-actions/{actionId}/approve",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question: "Are Procedures managed in the web UI or through the REST API?",
      answer:
        "Both. Skills/Procedures (`/assistant/skills`), Remote MCP connectors (`/assistant/connectors`), and pending action approvals (`/assistant/pending-actions`) all ship in the Teammate Admin UI as well as the REST API and CLI — so support leads can edit playbooks visually while engineering teams and coding agents can version-control procedures as code.",
    },
    {
      question:
        "What happens if two active procedures list different allowedTools?",
      answer:
        "When one or more active skills specify `allowedTools`, write tools outside the combined union of their lists are automatically disabled for that turn. Leaving `allowedTools` empty applies no additional restriction beyond each tool's base policy.",
    },
    {
      question: "Can a procedure run a write tool without human approval?",
      answer:
        "Only if an admin explicitly configures that specific tool's policy to `auto_write`. By default, write tools use `ask`, meaning the agent proposes a pending action with a `summary` and `previewDiff` that waits for a teammate's single-use approval token.",
    },
    {
      question:
        "Can the teammate copilot use the same procedures as the customer agent?",
      answer:
        "Yes. Every skill has an `assignments` object (`{ agent: boolean, copilot: boolean }`), so you can run internal-only playbooks for teammates in the inbox, customer-facing procedures in the widget, or share one procedure across both.",
    },
  ] satisfies PageFaqItem[],
};

export const OPERATOR_PAGE = {
  meta: {
    title: "Conversational Operator & Autopilot",
    description: `Shipped AI operations in ${name}: Conversational Operator console (web + Slack @mentions with slack_user_links permission enforcement), operational spike detection, PR-style config diff proposals (kb_article, agent_skill, assistant_guidance) with human-in-the-loop apply/reject, Autopilot signals, Teach drafting, and deterministic DAG workflows.`,
    canonical: "/product/operator",
  },
  hero: {
    eyebrow: "CONVERSATIONAL OPERATOR & AUTOPILOT",
    title:
      "Diagnose spikes and ship PR-style config diffs — always human-approved",
    highlight: "always human-approved",
    description:
      "Ask the Conversational Operator in the web console or via Slack @mentions to investigate support spikes, trace handoff clusters, and draft PR-style config diff proposals across KB articles, Skills, and Guidance rules — paired with Autopilot feedback signals, Teach drafting, and deterministic DAG workflows.",
    badges: [
      "Conversational Operator (Web + Slack)",
      "Operational Spike Detection",
      "PR-Style Config Diff Proposals (Apply / Reject)",
      "DAG workflows: 10 triggers · 14 ops · 7 actions",
    ],
  },
  metrics: [
    {
      value: "3 kinds",
      label: "PR-style diff proposals",
      detail:
        "Drafts reviewable diffs for `kb_article`, `agent_skill`, and `assistant_guidance` — never auto-applied without a human.",
      fillRatio: 0.9,
    },
    {
      value: "Web + Slack",
      label: "Operator console & @mentions",
      detail:
        "Converse in the Admin UI or Slack with strict `slack_user_links` workspace permission checks.",
      fillRatio: 0.95,
    },
    {
      value: "10 · 14 · 7",
      label: "DAG workflow primitives",
      detail:
        "10 outbox triggers, 14 condition operators, and 7 atomic routing actions with visual builder & REST API.",
      fillRatio: 0.85,
    },
    {
      value: "100%",
      label: "Human-in-the-loop writes",
      detail:
        "Every Operator diff proposal, Autopilot signal, and Teach snippet requires explicit teammate approval.",
      fillRatio: 1.0,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "conversational-operator",
      eyebrowLeft: "CONVERSATIONAL OPERATOR & SLACK OPS",
      eyebrowRight: "SPIKE DETECTION & PR DIFFS",
      lead: "Investigate support operations in plain English",
      accent: "and review every proposed fix like a PR",
      description:
        "Operator reads your live workspace telemetry, handoff clusters, QA scorecards, and knowledge base — surfacing operational spikes and producing reviewable config diff proposals instead of silently mutating production.",
      cards: [
        {
          eyebrow: "WEB + SLACK CONSOLE",
          title: "Conversational Operator with `slack_user_links` RBAC",
          description:
            "Open threaded investigations in the web Operator console or `@mention` Operator directly in Slack. Slack requests verify `slack_user_links` bindings so teammates only query and propose actions within their real workspace permissions.",
          surface: "UI + REST API",
          details: [
            "Threaded Operator sessions via /assistant/operator/threads",
            "Slack @mentions enforce `slack_user_links` identity & role checks",
            "Inspects live metrics, handoffs, and QA evaluations without leaking secrets",
          ],
          endpoint: "POST /assistant/operator/threads",
        },
        {
          eyebrow: "OPERATIONAL SPIKE DETECTION",
          title: "Catch ticket, handoff, and topic anomalies early",
          description:
            "Continuously monitors incoming queue volume, AI escalation reasons, and QA failure trends inside `/assistant/operator/overview` so support leads spot incidents and doc regressions before backlogs pile up.",
          surface: "UI + REST API",
          details: [
            "Tracks conversations, AI involvements, escalations, escalation rate, QA scores/flags, pending signals, knowledge gaps, and proposals",
            "Drills straight from an anomaly alert into an Operator thread",
          ],
          endpoint: "GET /assistant/operator/overview",
        },
        {
          eyebrow: "PR-STYLE DIFF PROPOSALS",
          title: "Explicit apply / reject diffs for KB, Skills & Guidance",
          description:
            "Turn any diagnosis into a structured, PR-style config diff proposal targeting `kb_article`, `agent_skill`, or `assistant_guidance`. Nothing changes until an authorized teammate inspects the diff and clicks Apply or Reject.",
          surface: "UI + REST API",
          details: [
            "Supports `kb_article`, `agent_skill`, and `assistant_guidance` targets",
            "Strict human-in-the-loop `apply` and `reject` endpoints & UI controls",
            "Pairs directly with Staged Releases for canary rollout after apply",
          ],
          endpoint: "POST /assistant/operator/proposals/{proposalId}/apply",
        },
      ],
    },
    {
      id: "shipped-autopilot",
      eyebrowLeft: "AUTOPILOT & WORKFLOW OPS",
      eyebrowRight: "PRODUCT & KNOWLEDGE OPS",
      lead: "Turn support noise into structured",
      accent: "product and knowledge assets",
      description:
        "Background workers continuously inspect resolved threads, feedback submissions, and verified releases — always surfacing reviewable proposals instead of silently mutating customer-facing data.",
      cards: [
        {
          eyebrow: "AUTOPILOT SIGNALS",
          title: "Extract feedback requests & bugs from conversations",
          description:
            "Autopilot scans support threads to spot feature requests and bug reports, matches them to existing posts, and queues them for 1-click acceptance as a new post or customer vote.",
          surface: "UI + REST API",
          details: [
            "Ignores general questions, thanks, and prompt-injected titles",
            "Preserves conversation link so customers hear back when it ships",
          ],
          href: "/product/feedback",
          linkLabel: "Explore Feedback Boards",
        },
        {
          eyebrow: "DUPLICATE DETECTION",
          title: "Cluster repeats & suggest clean merges",
          description:
            "Embedding similarity paired with an LLM verdict identifies duplicate feedback posts so teammates merge repeats in one click and consolidate every vote.",
          surface: "UI + REST API",
          details: [
            "Evaluated against 60 labelled pairs in duplicates.eval.ts (80% bar)",
            "Keeps roadmap prioritization grounded in true demand counts",
          ],
          href: "/product/feedback",
          linkLabel: "See duplicate merging",
        },
        {
          eyebrow: "TEACH KNOWLEDGE OPS",
          title: "Automated knowledge-gap discovery & drafting",
          description:
            "When teammates resolve a tricky thread, the Teach pipeline extracts durable facts, groups recurring topics, runs up to 3 clarifying questions, and drafts ready-to-approve snippets.",
          surface: "UI + REST API",
          details: [
            "Excludes internal notes and redacts personal data",
            "Optional 1-click draft Help Center article creation",
          ],
          href: "/product/analyze",
          linkLabel: "See Teach Loop",
        },
        {
          eyebrow: "CHANGELOG DRAFTING",
          title: "Draft release announcements from verified releases",
          description:
            "Generate structured changelog entries directly from linked feedback posts and verified releases, then publish to notify every voter and subscriber automatically.",
          surface: "UI + REST API",
          details: [
            "Evaluated in drafts.eval.ts (80% bar)",
            "Editable in the workspace Changelog editor before publishing",
          ],
          href: "/product/roadmap-changelog",
          linkLabel: "Explore Changelog",
        },
        {
          eyebrow: "SLACK Q&A & OPS",
          title: "Answer internal @mentions & run Slack Operator safely",
          description:
            "Enable the Slack assistant over an active Slack OAuth connection with signed event verification so teammates get grounded answers and run Operator checks right inside Slack.",
          surface: "UI + REST API",
          details: [
            "Validates required Slack OAuth scopes & signing secret before enabling",
            "Optimistic concurrency via expectedRevision on PUT /assistant/slack",
          ],
          endpoint: "PUT /assistant/slack",
        },
        {
          eyebrow: "DAG AUTOMATION ENGINE",
          title: "Deterministic branching workflows for inbox routing",
          description:
            "Author directed acyclic workflow graphs in the Admin UI or REST API with trigger, branch, and action nodes so routing, tagging, prioritization, and snoozing happen reliably in milliseconds.",
          surface: "UI + REST API",
          details: [
            "10 outbox triggers, 14 operators, 7 atomic actions",
            "Required-to-close attribute checks prevent premature closes",
          ],
          endpoint: "POST /automation/workflows",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question:
        "Can the Conversational Operator silently rewrite my workspace config without permission?",
      answer:
        "Never. Operator drafts PR-style config diff proposals (`kb_article`, `agent_skill`, or `assistant_guidance`) and queues them in `/assistant/operator/proposals`. Every proposal requires an authorized teammate to inspect the diff and explicitly click Apply (`POST /assistant/operator/proposals/{proposalId}/apply`) or Reject (`POST /assistant/operator/proposals/{proposalId}/reject`).",
    },
    {
      question:
        "How does Slack Ops enforce workspace permissions when teammates @mention Operator?",
      answer:
        "Every Slack event is first verified against your workspace Slack HMAC signing secret. Operator then resolves the Slack user via `slack_user_links` to their real workspace membership and role — enforcing exact RBAC permissions before returning diagnostics or allowing proposal creation.",
    },
    {
      question: "What operational spikes does Operator detect automatically?",
      answer:
        "The Operator overview (`GET /assistant/operator/overview`) surfaces conversations, AI involvements, escalations and escalation rate, QA scores and flags, pending signals, knowledge gaps, and proposals — letting teammates launch an Operator thread immediately to inspect root causes and draft targeted diff proposals.",
    },
    {
      question:
        "Does Autopilot automatically create public feedback posts without review?",
      answer:
        "No. Autopilot queues extracted requests and bug signals for teammate review so you decide whether to attach a signal as a vote on an existing post, create a new feedback post, or dismiss it.",
    },
  ] satisfies PageFaqItem[],
};

export const SERVICE_PAGE = {
  meta: {
    title: "Support & Service Platform",
    description: `Unite ${name}'s grounded AI Customer Agent, shared inbox, 3 ticket types (customer, back_office, tracker), macros, SLAs, collision warnings, scheduled/undo send, and multi-brand Help Center.`,
    canonical: "/product/service",
  },
  hero: {
    eyebrow: "SUPPORT & SERVICE",
    title: "AI Customer Agent and human helpdesk, built as one system",
    highlight: "built as one system",
    description:
      "Stop paying twice for an AI layer and a legacy inbox. Combine a grounded AI Customer Agent, teammate Copilot, omnichannel shared inbox, three native ticket workflows, collision protection, scheduled/undo send, and multi-brand Help Centers — with zero per-seat fees from Growth up.",
    badges: [
      "3 ticket types: customer, back_office, tracker",
      "Live presence & collision protection",
      "Structured AI-to-human handoff notes",
    ],
  },
  metrics: [
    {
      value: "3",
      label: "Native ticket categories",
      detail:
        "Run customer-facing tickets, internal back-office tasks, and cascading tracker tickets in one model.",
      fillRatio: 0.9,
    },
    {
      value: "500",
      label: "Linked tickets per tracker",
      detail:
        "One tracker ticket cascades status updates and reply-all announcements across up to 500 customer tickets.",
      fillRatio: 0.85,
    },
    {
      value: "0",
      label: "Per-seat tax on Growth+",
      detail:
        "Invite every support agent, engineer, and PM to collaborate in the inbox without seat penalties.",
      fillRatio: 1.0,
    },
    {
      value: "100%",
      label: "Reversible merges",
      detail:
        "Undo accidental conversation or ticket merges cleanly — restoring messages, tags, attachments, and statuses.",
      fillRatio: 0.8,
    },
  ] satisfies FlywheelMetric[],
  bands: [
    {
      id: "ai-and-inbox",
      eyebrowLeft: "AI AGENT + SHARED INBOX",
      eyebrowRight: "SEAMLESS HANDOFF",
      lead: "Grounded AI resolves the routine;",
      accent: "teammates get full context on the rest",
      description:
        "When the customer agent hands off — or a customer asks for a real person — the thread arrives in your shared inbox with a structured private note and Teammate Copilot ready to assist.",
      cards: [
        {
          eyebrow: "STRUCTURED HANDOFF",
          title: "Private summary notes with reason, steps & sources",
          description:
            "Every escalation posts a teammate-only internal note showing the exact handoff reason, confidence score, customer question, up to 8 attempted steps, and up to 8 consulted sources.",
          surface: "UI + REST API",
          details: [
            "Zero bare one-line handoff stubs",
            "Customers never have to repeat what they already explained",
          ],
          href: "/customer-agent",
          linkLabel: "Explore Customer Agent",
        },
        {
          eyebrow: "SHARED INBOX & COPILOT",
          title: "Chat, email, portal & GitHub Issues in one queue",
          description:
            "Work from Mine, Unassigned, Open, and Queued views alongside Teammate Copilot for workspace Q&A, thread summaries, text transforms, and approval-gated tool proposals.",
          surface: "UI + REST API",
          details: [
            "Two-way Gmail, Microsoft 365, IMAP/SMTP & custom DKIM domains",
            "Bidirectional GitHub Issues conversations",
          ],
          href: "/product/inbox",
          linkLabel: "Explore Shared Inbox",
        },
        {
          eyebrow: "MULTI-BRAND HELP CENTER",
          title: "Branded portals, multi-locale docs & status pages",
          description:
            "Run isolated Help Centers, customer portals, feedback boards, and status pages on custom domains for each brand — feeding the AI agent automatically.",
          surface: "UI + REST API",
          details: [
            "Custom domain, branding & languages in workspace settings UI",
            "Help Center article authoring & status incidents in Admin UI + REST API",
          ],
          href: "/product/help-center",
          linkLabel: "Explore Help Center",
        },
      ],
    },
    {
      id: "tickets-and-guardrails",
      eyebrowLeft: "TICKETS, MACROS & TEAM GUARDRAILS",
      eyebrowRight: "BUILT FOR REAL QUEUES",
      lead: "Structured ticket workflows and inbox safety",
      accent: "for fast-moving support teams",
      description:
        "Handle complex incidents, internal handoffs, and busy queues without double replies, missed SLAs, or irreversible mistakes.",
      cards: [
        {
          eyebrow: "3 TICKET CATEGORIES",
          title: "`customer`, `back_office`, and `tracker` tickets",
          description:
            "Pair `customer` tickets with portal visibility, isolate internal work in `back_office` tickets customers never see, and group up to 500 affected tickets under a `tracker` with cascading status updates and reply-all.",
          surface: "UI + REST API",
          details: [
            "Tickets, My Tickets, and detail views ship in the web UI",
            "Custom ticket types, statuses, watchers & external links",
          ],
          endpoint: "POST /tickets/{ticketId}/tracker/{trackerTicketId}",
        },
        {
          eyebrow: "LIVE PRESENCE & COLLISION",
          title: "See who is viewing or replying before you hit send",
          description:
            "Real-time thread presence on both conversations and tickets warns teammates before overlapping replies go out to a customer.",
          surface: "UI + REST API",
          details: [
            "Tracks active viewers and composers per thread",
            "Eliminates embarrassing duplicate teammate responses",
          ],
          endpoint: "GET /conversations/{conversationId}/presence",
        },
        {
          eyebrow: "SCHEDULED, UNDO SEND & MERGES",
          title: "Recall held replies & undo accidental merges",
          description:
            "Hold outgoing replies in `scheduled` delivery state for undo-send or timed release (`recalled` before delivery), and reverse conversation or ticket merges transactionally.",
          surface: "REST API",
          details: [
            "Scheduled replies stay hidden from customers until released",
            "Reversible merges restore messages, attachments, tags & statuses",
          ],
          endpoint: "POST /conversations/merges/{mergeId}/undo",
        },
        {
          eyebrow: "MACROS & SLA POLICIES",
          title: "Reusable multi-step macros & office-hours SLAs",
          description:
            "Apply consistent reply + status + tag bundles with one macro call, and enforce workspace SLA policies anchored to your team's business hours in the Admin UI or REST API.",
          surface: "UI + REST API",
          details: [
            "Default & per-policy SLA targets with office-hours schedules",
            "Pairs with DAG Automation Workflows for automatic escalation",
          ],
          endpoint: "POST /macros/{macroId}/apply",
        },
      ],
    },
  ] satisfies CapabilityBand[],
  faqs: [
    {
      question:
        "How do customer, back_office, and tracker tickets work together?",
      answer:
        "`customer` tickets pair with a customer conversation and appear in their portal. `back_office` tickets track internal work (like billing adjustments or security reviews) that customers never see. `tracker` tickets group up to 500 related customer tickets — such as an incident or widespread bug — so updating the tracker's status or sending a reply-all cascades to every linked customer ticket.",
    },
    {
      question:
        "What does a teammate see when the AI Customer Agent hands off a thread?",
      answer:
        "The agent posts an internal private note containing the handoff reason, confidence percentage, original customer question, attempted steps (up to 8), and consulted sources (up to 8). Teammates can immediately pick up the conversation without asking the customer to repeat themselves.",
    },
    {
      question:
        "Which Support & Service features are in the web UI vs. configured via REST API?",
      answer:
        "The shared inbox, tickets, triage queue, live presence & collision warnings, multi-brand portal/domain settings, macros, SLA policies, visual DAG workflows, Help Center article authoring, status page incident management, feedback boards, roadmap, and changelog all ship in both the web Admin UI and the documented REST API. Scheduled/undo send controls and reversible merge endpoints are also available through the REST API.",
    },
    {
      question:
        "Do I pay per support seat to bring engineers and product managers into tickets?",
      answer:
        "No. Starter includes 2 members ($4/mo per extra seat), and Growth ($40/mo), Business ($120/mo), and Enterprise include unlimited teammates with zero per-seat fees — so support, product, and engineering work in one shared workspace.",
    },
  ] satisfies PageFaqItem[],
};

export const FLYWHEEL_RELATED_ROUTES: Record<string, RelatedRoute[]> = {
  "customer-agent": [
    {
      eyebrow: "AI FLYWHEEL",
      title: "Capabilities overview",
      description:
        "Walk through all four stages: Train, Test, Deploy, and Analyze.",
      href: "/capabilities",
    },
    {
      eyebrow: "SUPPORT & SERVICE",
      title: "Unified Inbox & Tickets",
      description:
        "See how AI handoffs, 3 ticket types, and collision protection work together.",
      href: "/product/service",
    },
    {
      eyebrow: "OPERATIONS",
      title: "Operations & Autopilot",
      description:
        "Inspect shipped demand extraction, DAG workflows, and Slack Q&A.",
      href: "/product/operator",
    },
  ],
  capabilities: [
    {
      eyebrow: "01 · TRAIN",
      title: "Knowledge, rules & MCP",
      description:
        "Procedures, 500 snippets, 100 web sources, decline topics, and Remote MCP.",
      href: "/product/train",
    },
    {
      eyebrow: "02 · TEST, QA & RELEASES",
      title: "Evals, QA Scorecards & Canary Rollout",
      description:
        "Pre-auto replay gate, weighted live QA scorecards, and staged releases with 1-click rollback.",
      href: "/product/testing",
    },
    {
      eyebrow: "04 · ANALYZE",
      title: "Observability & Teach",
      description:
        "Resolution quality, 3-question Teach loop, search gaps, and spend caps.",
      href: "/product/analyze",
    },
  ],
  train: [
    {
      eyebrow: "DEEP DIVE",
      title: "AI Procedures & Skills",
      description:
        "Author up to 100 multi-step skills with scoped allowedTools and MCP.",
      href: "/product/procedures",
    },
    {
      eyebrow: "NEXT STAGE · 02",
      title: "Test & Evaluate",
      description:
        "Verify grounding and decline topics before enabling auto mode.",
      href: "/product/testing",
    },
    {
      eyebrow: "OVERVIEW",
      title: "AI Flywheel",
      description:
        "Return to the 4-stage Train -> Test -> Deploy -> Analyze loop.",
      href: "/capabilities",
    },
  ],
  testing: [
    {
      eyebrow: "PREVIOUS · 01",
      title: "Train & Guardrails",
      description:
        "Configure knowledge ceilings, decline policies, and Remote MCP tools.",
      href: "/product/train",
    },
    {
      eyebrow: "NEXT · 03",
      title: "Deploy across 9+ Channels",
      description:
        "Roll out across web widget, email, voice AI, WhatsApp, IG, Messenger, Discord, SMS, Slack, GitHub, and mobile SDKs.",
      href: "/channels",
    },
    {
      eyebrow: "TRUST",
      title: "Security & Privacy",
      description:
        "PostgreSQL RLS, OAuth SSO, audit logs, GDPR export, and JWT widget identity.",
      href: "/security",
    },
  ],
  analyze: [
    {
      eyebrow: "NEXT LOOP · 01",
      title: "Train on new insights",
      description:
        "Feed approved Teach snippets and search gaps back into grounded retrieval.",
      href: "/product/train",
    },
    {
      eyebrow: "OPERATIONS",
      title: "Operations & Autopilot",
      description:
        "Automate feedback signals, duplicate merges, and DAG inbox routing.",
      href: "/product/operator",
    },
    {
      eyebrow: "PRICING",
      title: "Flat pricing & BYOK",
      description:
        "Compare included AI reply tiers and unlimited BYOK key usage.",
      href: "/pricing",
    },
  ],
  procedures: [
    {
      eyebrow: "01 · TRAIN",
      title: "Knowledge & Guidance",
      description:
        "Pair procedures with 500 snippets, 100 guidance rules, and decline topics.",
      href: "/product/train",
    },
    {
      eyebrow: "02 · TEST",
      title: "Testing & Action Approvals",
      description:
        "Gate write tools with previewDiff and single-use approval tokens.",
      href: "/product/testing",
    },
    {
      eyebrow: "03 · SERVICE",
      title: "Support & Service",
      description:
        "See how procedures hand off cleanly into shared inbox tickets.",
      href: "/product/service",
    },
  ],
  operator: [
    {
      eyebrow: "VISION",
      title: "AI Customer Agent",
      description:
        "How support resolution, feedback demand, and releases connect in one loop.",
      href: "/customer-agent",
    },
    {
      eyebrow: "04 · ANALYZE",
      title: "Analyze & Teach Loop",
      description:
        "Track resolution quality, knowledge gaps, and workspace spend budgets.",
      href: "/product/analyze",
    },
    {
      eyebrow: "03 · SERVICE",
      title: "Support & Service",
      description:
        "Pair DAG workflows with 3 ticket types, macros, SLAs, and collision guards.",
      href: "/product/service",
    },
  ],
  service: [
    {
      eyebrow: "VISION",
      title: "AI Customer Agent",
      description:
        "Explore the unified support-to-product manifesto and BYOK engine.",
      href: "/customer-agent",
    },
    {
      eyebrow: "FLYWHEEL",
      title: "Capabilities overview",
      description:
        "See Train, Test, Deploy, and Analyze working as one continuous system.",
      href: "/capabilities",
    },
    {
      eyebrow: "CHANNELS",
      title: "All 9+ Channels",
      description:
        "Web widget, email, voice AI, WhatsApp, IG, Messenger, Discord, SMS, portal, GitHub, Slack, and mobile SDKs.",
      href: "/channels",
    },
  ],
};
