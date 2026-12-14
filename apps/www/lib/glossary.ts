import { brand } from "@kaneo/branding";

export type GlossaryCategory =
  | "AI Architecture"
  | "Safety & Evals"
  | "Support Operations"
  | "Feedback & Product"
  | "Security & Platform"
  | "Metrics & Pricing";

export type GlossaryTerm = {
  slug: string;
  term: string;
  category: GlossaryCategory;
  shortDefinition: string;
  deepDive: string[];
  whyItMatters: string;
  howPlatformHandlesIt: string;
  relatedSlugs: string[];
  learnMoreHref: string;
};

export const glossaryCategories: GlossaryCategory[] = [
  "AI Architecture",
  "Safety & Evals",
  "Support Operations",
  "Feedback & Product",
  "Security & Platform",
  "Metrics & Pricing",
];

const name = brand.name;

export const glossaryTerms: GlossaryTerm[] = [
  {
    slug: "agentic-rag",
    term: "Agentic RAG",
    category: "AI Architecture",
    shortDefinition:
      "Retrieval-augmented generation extended with multi-step reasoning, dynamic source selection, and governed tool calls to answer questions that static docs alone cannot resolve.",
    deepDive: [
      "Standard RAG runs a single retrieval lookup and injects top passages into one prompt. Agentic RAG adds a controlled execution loop: the agent can inspect conversation context, select a matching procedure, run read-only lookups against live account or billing systems, and combine those facts with help center documentation.",
      "Because an agentic loop can decide which sources and tools to invoke, reliability depends on strict boundaries—audience-scoped retrieval, tool allowlists, hard retrieval gates, and explicit human approval before any state-changing write executes.",
    ],
    whyItMatters:
      "Roughly half of real SaaS support questions depend on live account state rather than static articles. Agentic RAG resolves operational tickets accurately without sacrificing auditability or safety.",
    howPlatformHandlesIt: `${name} pairs hybrid lexical and vector retrieval with named skills, remote MCP tool connectors, per-tool execution policies (lookup, ask, auto_write, disabled), and a post-LLM citation guard so every agentic reply stays verifiable.`,
    relatedSlugs: [
      "hybrid-retrieval",
      "procedures-skills",
      "model-context-protocol-mcp",
      "retrieval-gate",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "ai-customer-agent",
    term: "AI Customer Agent",
    category: "AI Architecture",
    shortDefinition:
      "An autonomous support system that answers customer questions across chat, email, portal, and messaging channels using verified knowledge sources, procedures, and governed escalations.",
    deepDive: [
      "Unlike scripted decision-tree chatbots that break whenever a customer phrases a question unexpectedly, an AI customer agent interprets natural language, searches approved documentation, executes read-only checks when permitted, and writes a cited response tailored to the thread.",
      "Production-grade AI customer agents are designed around clear boundaries: they short-circuit immediately when a person asks for a human, escalate topics outside their policy scope, and attach a private summary note so the receiving teammate never asks the customer to repeat themselves.",
    ],
    whyItMatters:
      "Instant, accurate answers to repetitive questions cut first response times to seconds while letting human support engineers spend their time on complex debugging and high-value accounts.",
    howPlatformHandlesIt: `${name} runs a deterministic multi-stage pipeline—human-request short-circuit, audience-scoped hybrid retrieval, hard retrieval gate, grounded generation with skills, and post-LLM citation checks—gated behind pre-launch evals before enabling auto mode.`,
    relatedSlugs: [
      "agentic-rag",
      "copilot-agent-assist",
      "draft-mode-ai",
      "escalation-policy",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "ai-evals",
    term: "AI Evals",
    category: "Safety & Evals",
    shortDefinition:
      "Automated test suites that measure an AI support agent's grounding, citation accuracy, escalation behavior, decline-topic enforcement, and tool usage before and after changes ship.",
    deepDive: [
      "Prompt edits, new help articles, model swaps, and procedure updates can introduce subtle regressions that manual spot-checking misses. AI evals run curated scenarios and deterministic replay checks against the exact runtime pipeline to verify invariants.",
      "Effective support eval suites combine deterministic assertions (did an always-handoff topic escalate? did zero-retrieval block generation? did citations match retrieved passages?) with behavioral checks for tone, completeness, and duplicate or tag classification.",
    ],
    whyItMatters:
      "Without repeatable evals, every documentation edit or model upgrade becomes an untested production experiment performed directly on paying customers.",
    howPlatformHandlesIt: `${name} includes deterministic guardrail eval runs that must pass before a channel can be promoted to auto mode, backed by live evaluation suites covering grounding, citations, escalation, decline topics, duplicates, tags, sentiment, and summaries.`,
    relatedSlugs: [
      "eval-driven-delivery",
      "hallucination-prevention",
      "citation-guard",
      "draft-mode-ai",
    ],
    learnMoreHref: "/blog/eval-driven-ai-support-before-going-live",
  },
  {
    slug: "always-handoff-policy",
    term: "Always-Handoff Policy",
    category: "Safety & Evals",
    shortDefinition:
      "A strict decline rule that forces an AI customer agent to immediately route matching conversations to a human teammate without generating an automated answer.",
    deepDive: [
      "Some support topics carry legal, financial, or reputational risk that should never be handled autonomously—such as security vulnerability disclosures, chargeback threats, enterprise contract disputes, or account deletion requests.",
      "An always-handoff policy evaluates incoming messages before generation runs. When a topic matches, the system bypasses LLM reply generation, sets the thread for human review, and preserves full context for the assigned teammate.",
    ],
    whyItMatters:
      "Enforcing mandatory escalation in code rather than prompt prose guarantees high-stakes threads never receive an improvised or legally binding AI response.",
    howPlatformHandlesIt: `${name} lets workspaces declare always_handoff decline topics alongside quote_only policies and verifies their enforcement inside the mandatory pre-auto evaluation gate.`,
    relatedSlugs: [
      "decline-policy",
      "quote-only-policy",
      "escalation-policy",
      "human-in-the-loop",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "api-key-scoping",
    term: "API Key Scoping",
    category: "Security & Platform",
    shortDefinition:
      "Restricting each programmatic API credential to explicit permissions, workspace boundaries, and expiration windows so a leaked token cannot access unrelated data or actions.",
    deepDive: [
      "Over-privileged static admin keys turn every CI script, webhook worker, or third-party integration into a single point of compromise. Scoped keys enforce least privilege by allowing only the exact read or write operations a caller needs.",
      "Pairing permission scopes with mandatory expiration dates and audit logging lets security teams rotate credentials smoothly and trace every automated mutation back to a specific integration.",
    ],
    whyItMatters:
      "Support workspaces hold sensitive customer emails, account metadata, and private notes. Scoped, expiring keys contain the blast radius if an external tool or script is ever misconfigured.",
    howPlatformHandlesIt: `${name} supports workspace-scoped, expiring API keys with fine-grained permission boundaries, confined external app registrations, and immutable audit logs recording key usage.`,
    relatedSlugs: [
      "row-level-security-rls",
      "verified-identity-jwt",
      "back-channel-logout",
      "model-context-protocol-mcp",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "back-channel-logout",
    term: "Back-Channel Logout",
    category: "Security & Platform",
    shortDefinition:
      "A server-to-server OAuth/OIDC protocol that lets an identity provider immediately revoke a user's active sessions across connected apps without relying on browser redirects.",
    deepDive: [
      "In browser-based front-channel logout, closing a laptop or blocking third-party cookies can leave an active session alive inside downstream SaaS apps even after an employee is offboarded in Okta or Microsoft Entra ID.",
      "Back-channel logout solves this by having the identity provider send a signed logout token directly to the application's backend endpoint, invalidating matching sessions immediately across all open devices.",
    ],
    whyItMatters:
      "When a support teammate leaves a company or a laptop is lost, delayed session revocation leaves live customer conversations and export tools exposed.",
    howPlatformHandlesIt: `${name} Enterprise OAuth SSO supports signed back-channel logout so identity-provider deprovisioning terminates workspace sessions immediately.`,
    relatedSlugs: [
      "row-level-security-rls",
      "api-key-scoping",
      "verified-identity-jwt",
      "multi-brand-support",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "byok-ai",
    term: "BYOK AI (Bring Your Own Key)",
    category: "Metrics & Pricing",
    shortDefinition:
      "Connecting your own encrypted LLM provider API key (such as OpenAI, Anthropic, or OpenRouter) to a support platform so you pay raw token costs directly with zero vendor markup.",
    deepDive: [
      "Most legacy AI support platforms bundle inference behind opaque per-resolution charges (often $0.99 per resolved conversation) and lock customers into a single vendor-controlled model stack.",
      "BYOK decouples the support workflow engine from inference billing. Workspaces store encrypted provider credentials, select which models power fast triage versus deep reasoning, and keep data processing covered under their own direct zero-retention agreements with their model provider.",
    ],
    whyItMatters:
      "As frontier model token prices fall, BYOK lets growing teams scale automated support to tens of thousands of conversations without paying a 50x–100x per-resolution markup.",
    howPlatformHandlesIt: `${name} includes generous managed AI replies on every tier ($10/$40/$120) and allows unlimited, uncounted AI replies at $0 platform overage when using your own OpenAI, Anthropic, OpenRouter, or OpenAI-compatible key—paired with workspace spend caps.`,
    relatedSlugs: [
      "outcome-based-pricing",
      "ai-customer-agent",
      "copilot-agent-assist",
      "deflection-rate",
    ],
    learnMoreHref: "/blog/flat-pricing-and-byok-vs-per-outcome-ai",
  },
  {
    slug: "canned-response",
    term: "Canned Response",
    category: "Support Operations",
    shortDefinition:
      "A reusable, templated reply snippet that support teammates insert into a conversation to answer recurring questions quickly and consistently.",
    deepDive: [
      "Canned responses standardize phrasing for common explanations—such as troubleshooting steps, plan comparison answers, or bug-report templates—while letting teammates personalize variables like customer name or workspace URL before sending.",
      "Unlike a full macro, a canned response only inserts message text and does not automatically modify conversation status, tags, assignees, or linked records.",
    ],
    whyItMatters:
      "Consistent wording reduces typos, speeds up onboarding for new support teammates, and ensures customers receive accurate technical instructions every time.",
    howPlatformHandlesIt: `${name} pairs reusable reply snippets and macros in the shared inbox with AI copilot suggestions and knowledge snippets that also keep the help center and customer agent aligned.`,
    relatedSlugs: [
      "macro",
      "shared-inbox",
      "first-response-time",
      "help-center",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "changelog-automation",
    term: "Changelog Automation",
    category: "Feedback & Product",
    shortDefinition:
      "Generating customer-facing release announcements directly from linked engineering tasks and feedback posts, then automatically notifying everyone who requested those improvements.",
    deepDive: [
      "Manual changelogs fall behind because engineers write commit messages for other engineers while support and product teams lack time to cross-reference which customers asked for each fix.",
      "Changelog automation connects completed tasks, merged feedback posts, and verified releases so teams can draft clear customer-facing notes in seconds, publish to the public changelog and in-app widget, and notify every linked requester without exporting spreadsheets.",
    ],
    whyItMatters:
      "Shipping a requested fix builds retention only if the customers who asked actually learn it shipped—and live changelog entries immediately update your AI support agent's knowledge.",
    howPlatformHandlesIt: `${name} drafts changelog entries from verified releases and linked feedback items, publishes them to your portal and embeddable widget, indexes them for the AI agent, and notifies subscribed requesters automatically.`,
    relatedSlugs: [
      "verified-release",
      "feedback-board",
      "public-roadmap",
      "duplicate-feedback-merging",
    ],
    learnMoreHref: "/product/roadmap-changelog",
  },
  {
    slug: "citation-guard",
    term: "Citation Guard",
    category: "Safety & Evals",
    shortDefinition:
      "A post-generation verification layer that inspects an AI reply before delivery to confirm factual claims are backed by retrieved, audience-authorized source passages.",
    deepDive: [
      "Even when relevant documentation is supplied in the prompt, language models occasionally blend verified facts with training-data assumptions or cite an article that does not support the generated statement.",
      "A citation guard runs after model generation and checks that required citations are present, reference genuine retrieved sources within the customer's visibility tier, and satisfy strict modes such as quote-only responses. If verification fails, the reply is held back and routed to a teammate.",
    ],
    whyItMatters:
      "Catching unsupported statements before a message reaches the customer prevents confident misinformation on pricing, limits, security guarantees, or API behavior.",
    howPlatformHandlesIt: `${name} runs a deterministic post-LLM citation guard and confidence check on every AI customer agent response, escalating with a private summary note whenever citation requirements are not met.`,
    relatedSlugs: [
      "grounding",
      "retrieval-gate",
      "quote-only-policy",
      "hallucination-prevention",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "collision-detection",
    term: "Collision Detection",
    category: "Support Operations",
    shortDefinition:
      "Real-time presence awareness inside a shared inbox that shows when another teammate is viewing or typing a reply on the same conversation, preventing duplicate responses.",
    deepDive: [
      "In busy support queues, two teammates often open the newest urgent ticket at the same moment. Without live presence signals, both spend five minutes writing answers and the customer receives two conflicting emails thirty seconds apart.",
      "Collision detection broadcasts viewer and composer activity over WebSockets so teammates immediately see who else is on the thread and avoid stepping on each other's work.",
    ],
    whyItMatters:
      "Duplicate replies waste teammate effort and immediately signal disorganization to customers dealing with an urgent issue.",
    howPlatformHandlesIt: `${name} provides real-time live presence and collision indicators inside the shared inbox, paired with scheduled and undo send so teammates coordinate cleanly on active threads.`,
    relatedSlugs: [
      "shared-inbox",
      "first-response-time",
      "sla-policy",
      "macro",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "confidence-threshold",
    term: "Confidence Threshold",
    category: "Safety & Evals",
    shortDefinition:
      "The minimum grounding and certainty score an AI support response must meet before it is allowed to send automatically rather than escalating to a human teammate.",
    deepDive: [
      "Different teams and industries tolerate different levels of automation risk. A developer documentation widget may prefer answering moderate-confidence how-to questions, while a regulated fintech workspace may require near-certainty before sending an automated reply.",
      "A configurable confidence threshold gives teams an explicit dial between coverage and conservatism: replies scoring below the threshold are withheld from automatic delivery and handed off cleanly to the inbox queue.",
    ],
    whyItMatters:
      "Calibrating the confidence threshold lets teams expand automation safely as their help center matures instead of making an all-or-nothing bet.",
    howPlatformHandlesIt: `${name} lets workspaces tune the AI customer agent confidence threshold between 0.50 and 0.99 alongside retrieval gating, citation guards, and per-channel draft mode.`,
    relatedSlugs: [
      "retrieval-gate",
      "citation-guard",
      "escalation-policy",
      "resolution-rate",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "copilot-agent-assist",
    term: "Copilot (Agent Assist)",
    category: "AI Architecture",
    shortDefinition:
      "An internal AI assistant embedded inside the teammate inbox that summarizes long threads, drafts grounded replies, searches internal runbooks, and surfaces relevant context without messaging customers directly.",
    deepDive: [
      "While an AI customer agent interacts directly with end users using only public knowledge, a teammate copilot works behind the scenes with access to both public articles and internal team-only documentation, past tickets, and workspace tools.",
      "Support engineers use copilot to condense 30-message escalations into a crisp timeline, rewrite rough technical notes into clear customer explanations, or pull live context before hitting send.",
    ],
    whyItMatters:
      "Even on complex threads that should never be fully automated, agent assist cuts handle time dramatically and helps newer teammates answer with the accuracy of senior engineers.",
    howPlatformHandlesIt: `${name} includes a built-in teammate copilot for workspace Q&A, grounded reply drafts, thread summaries, and text transforms—included starting on Growth with zero per-seat copilot add-on fees.`,
    relatedSlugs: [
      "ai-customer-agent",
      "draft-mode-ai",
      "human-in-the-loop",
      "shared-inbox",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "csat",
    term: "CSAT (Customer Satisfaction Score)",
    category: "Metrics & Pricing",
    shortDefinition:
      "A post-interaction metric measuring the percentage of customers who rate a resolved support conversation positively on a short survey.",
    deepDive: [
      "CSAT is typically collected immediately after a conversation closes via a lightweight one-click rating prompt in email or the chat widget, optionally followed by a free-text comment.",
      "On its own, CSAT can lag behind root-cause product issues; pairing CSAT scores with conversation tags, AI versus human attribution, and linked feedback posts reveals whether low scores stem from slow replies, wrong AI answers, or missing product capabilities.",
    ],
    whyItMatters:
      "Tracking CSAT alongside resolution rate prevents teams from optimizing for fast ticket closure at the expense of actual customer satisfaction.",
    howPlatformHandlesIt: `${name} tracks conversation outcomes, feedback signals, and AI performance analytics inside one reporting layer so teams see how support quality connects to product gaps.`,
    relatedSlugs: [
      "resolution-rate",
      "first-response-time",
      "deflection-rate",
      "sla-policy",
    ],
    learnMoreHref: "/guides/support-metrics-for-product-teams",
  },
  {
    slug: "customer-portal",
    term: "Customer Portal",
    category: "Support Operations",
    shortDefinition:
      "A branded, self-service web destination where customers can search help articles, view and reply to their support tickets, submit and upvote feature requests, follow the roadmap, and check service status.",
    deepDive: [
      "When customers have to email a black-hole address for tickets, visit a second subdomain for documentation, a third tool for feature requests, and a fourth site for status updates, self-service adoption drops and duplicate tickets climb.",
      "A unified customer portal consolidates those touchpoints behind one custom domain and consistent login experience, giving authenticated users visibility into their own history and product progress.",
    ],
    whyItMatters:
      "A clear portal lowers routine status-check tickets while turning passive users into active participants in your roadmap and changelog.",
    howPlatformHandlesIt: `${name} ships a unified customer portal combining help center, ticket history, feedback boards, public roadmap, changelog, and status page on custom domains—with full multi-brand isolation on Business and Enterprise.`,
    relatedSlugs: [
      "help-center",
      "feedback-board",
      "multi-brand-support",
      "verified-identity-jwt",
    ],
    learnMoreHref: "/product/help-center",
  },
  {
    slug: "decline-policy",
    term: "Decline Policy",
    category: "Safety & Evals",
    shortDefinition:
      "An explicit rule set defining topics where an AI customer agent must restrict its response behavior—either quoting approved text verbatim or escalating immediately to a human.",
    deepDive: [
      "General-purpose instructions like 'be careful with billing or legal questions' leave too much room for interpretation when a customer pushes back or asks a leading question.",
      "Structured decline policies classify sensitive topics explicitly into modes such as quote-only (only repeat vetted wording with citations) or always-handoff (skip generation and route to a teammate), making compliance auditable and testable.",
    ],
    whyItMatters:
      "Regulated teams and high-trust SaaS brands need provable guarantees about what their AI agent will refuse to improvise.",
    howPlatformHandlesIt: `${name} enforces quote_only and always_handoff decline policies deterministically in the customer agent pipeline and verifies them automatically inside pre-launch eval runs.`,
    relatedSlugs: [
      "always-handoff-policy",
      "quote-only-policy",
      "guidance-rules",
      "ai-evals",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "deflection-rate",
    term: "Deflection Rate",
    category: "Metrics & Pricing",
    shortDefinition:
      "The percentage of incoming support inquiries answered through self-service or an AI agent without requiring a human teammate to intervene.",
    deepDive: [
      "Deflection rate measures how much queue volume never reaches a human inbox. It is useful for capacity planning, especially when launching a help center or embeddable widget.",
      "However, deflection rate alone is easy to misread: if customers abandon a frustrated chat session without escalating, naive dashboards count that as a deflection. Mature teams pair deflection with resolution rate, reopen rate, and transcript reviews.",
    ],
    whyItMatters:
      "Understanding the difference between genuine resolution and silent abandonment keeps automation focused on customer outcomes rather than vanity ratios.",
    howPlatformHandlesIt: `${name} reports AI involvement, resolution, handoff reasons, and unanswered knowledge gaps side by side so teams measure true resolved demand instead of superficial deflection.`,
    relatedSlugs: [
      "resolution-rate",
      "involvement-rate",
      "csat",
      "knowledge-gap",
    ],
    learnMoreHref: "/guides/support-metrics-for-product-teams",
  },
  {
    slug: "dkim-sending-domain",
    term: "DKIM Sending Domain",
    category: "Security & Platform",
    shortDefinition:
      "A verified custom email domain configured with cryptographic DomainKeys Identified Mail (DKIM) DNS records so outbound support replies authenticate cleanly under your own brand.",
    deepDive: [
      "When a helpdesk sends email from a generic shared domain without proper DKIM and SPF alignment, mailbox providers flag replies as suspicious, fold them into spam folders, or display an awkward 'via vendor.com' warning beside your sender name.",
      "Configuring a DKIM sending domain attaches a verifiable cryptographic signature to every outbound ticket reply, passwordless portal login email, and changelog notification, proving the message genuinely originated from your authorized domain.",
    ],
    whyItMatters:
      "High email deliverability ensures urgent support answers and release updates actually reach customer inboxes—especially across multi-brand setups.",
    howPlatformHandlesIt: `${name} supports custom DKIM sending domains alongside two-way Gmail, Microsoft 365, and IMAP/SMTP mailboxes plus inbound MIME forwarding with SPF/DKIM verification.`,
    relatedSlugs: [
      "multi-brand-support",
      "shared-inbox",
      "customer-portal",
      "row-level-security-rls",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "draft-mode-ai",
    term: "Draft-Mode AI",
    category: "Safety & Evals",
    shortDefinition:
      "A safe rollout stage where an AI customer agent executes its full retrieval and guardrail pipeline on live incoming tickets but saves suggested replies for teammate review instead of sending automatically.",
    deepDive: [
      "Testing an AI agent with synthetic questions never captures the messy phrasing, partial screenshots, and edge cases found in real customer queues. Yet switching directly to autonomous replies carries unnecessary risk.",
      "Draft mode bridges the gap: the agent generates grounded drafts into an isolated review queue on real conversations. Teammates inspect accuracy, spot missing docs, refine guidance rules, and approve or edit replies before promoting the channel to auto mode.",
    ],
    whyItMatters:
      "Draft mode delivers immediate productivity gains from day one while letting teams validate real-world answer quality with zero risk of sending an unreviewed message.",
    howPlatformHandlesIt: `${name} supports per-channel off, draft, and auto modes with an isolated draft review queue so teams can validate live performance and pass evals before enabling autonomous sending.`,
    relatedSlugs: [
      "eval-driven-delivery",
      "ai-customer-agent",
      "human-in-the-loop",
      "copilot-agent-assist",
    ],
    learnMoreHref: "/blog/eval-driven-ai-support-before-going-live",
  },
  {
    slug: "duplicate-feedback-merging",
    term: "Duplicate Feedback Merging",
    category: "Feedback & Product",
    shortDefinition:
      "Consolidating multiple customer requests that describe the same underlying feature or bug into a single canonical post while preserving every vote, linked conversation, and requester.",
    deepDive: [
      "Customers rarely use the same vocabulary. One asks for 'Excel export', another for 'CSV download', and a third for 'monthly finance spreadsheet'. Left unmerged, real demand splinters across five low-vote posts that never reach the top of the backlog.",
      "Proper duplicate merging redirects redundant posts to one canonical item, sums unique voters without double-counting, keeps every original support thread attached, and guarantees all merged requesters get notified when the work ships.",
    ],
    whyItMatters:
      "Clean deduplication turns noisy feedback boards into an accurate, ranked map of real customer demand.",
    howPlatformHandlesIt: `${name} detects recurring product signals across inbox conversations, suggests duplicate clusters, and merges posts while preserving all votes, linked tickets, and subscriber notifications.`,
    relatedSlugs: [
      "feedback-board",
      "public-roadmap",
      "verified-release",
      "changelog-automation",
    ],
    learnMoreHref: "/product/feedback",
  },
  {
    slug: "escalation-policy",
    term: "Escalation Policy",
    category: "Support Operations",
    shortDefinition:
      "The rules governing when and how an AI agent or frontline teammate hands a conversation over to a human specialist or higher-tier engineering queue.",
    deepDive: [
      "Good escalation policies define both triggers and handoff quality. Triggers include explicit customer requests for a person, low retrieval confidence, decline-topic matches, SLA breach risk, or repeated back-and-forth without resolution.",
      "Equally important is the handoff payload: tagging the queue, assigning the right owner, and attaching a concise private summary of what the customer asked and which sources or tools were already checked.",
    ],
    whyItMatters:
      "Frictionless escalation builds trust in automated support—customers forgive an AI agent that hands off gracefully far more readily than one that traps them in a loop.",
    howPlatformHandlesIt: `${name} short-circuits explicit human requests with zero LLM call, caps automated replies at five per hour to prevent loops, and writes private summary notes automatically on every AI-to-human handoff.`,
    relatedSlugs: [
      "always-handoff-policy",
      "confidence-threshold",
      "sla-policy",
      "human-in-the-loop",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "eval-driven-delivery",
    term: "Eval-Driven Delivery",
    category: "Safety & Evals",
    shortDefinition:
      "An operational discipline where changes to an AI agent's prompts, skills, knowledge sources, or models must pass automated evaluation suites before taking effect in autonomous channels.",
    deepDive: [
      "Software teams rely on continuous integration so a refactor in one file cannot silently break checkout. Eval-driven delivery brings the same engineering rigor to AI customer support.",
      "Whenever a team updates guidance rules, imports new docs, or prepares to turn on auto replies, deterministic replay checks and behavioral evals verify that handoff triggers, citation checks, decline policies, and retrieval gates still hold.",
    ],
    whyItMatters:
      "Eval-driven delivery replaces guesswork and anxious manual spot-checks with repeatable, auditable release gates.",
    howPlatformHandlesIt: `${name} requires passing a deterministic guardrail eval run before unlocking auto mode on any channel, paired with draft-mode previews and structured evaluation suites.`,
    relatedSlugs: [
      "ai-evals",
      "draft-mode-ai",
      "citation-guard",
      "retrieval-gate",
    ],
    learnMoreHref: "/blog/eval-driven-ai-support-before-going-live",
  },
  {
    slug: "feedback-board",
    term: "Feedback Board",
    category: "Feedback & Product",
    shortDefinition:
      "A structured forum—public or workspace-internal—where customers and teammates log feature requests, report recurring friction, upvote priorities, and track status from intake to release.",
    deepDive: [
      "A feedback board works best when it is connected directly to the support inbox rather than treated as an isolated suggestion box. Most customers never visit a standalone voting portal; they describe what they need while chatting with support.",
      "By letting teammates link inbox threads straight onto feedback posts (or letting Autopilot detect feature signals automatically), product teams capture demand from both vocal voters and everyday support conversations.",
    ],
    whyItMatters:
      "Centralizing customer requests with account context replaces anecdotal 'loudest voice in Slack' roadmap debates with verifiable demand.",
    howPlatformHandlesIt: `${name} embeds feedback boards natively beside the shared inbox, public roadmap, project boards, and changelog—so linking a ticket to a feature post takes two clicks and notifies the customer when it ships.`,
    relatedSlugs: [
      "duplicate-feedback-merging",
      "public-roadmap",
      "verified-release",
      "changelog-automation",
    ],
    learnMoreHref: "/product/feedback",
  },
  {
    slug: "first-response-time",
    term: "First Response Time (FRT)",
    category: "Metrics & Pricing",
    shortDefinition:
      "The elapsed time between a customer submitting a new support inquiry and receiving the first substantive reply from an AI agent or human teammate.",
    deepDive: [
      "First Response Time is one of the strongest predictors of customer trust, particularly during onboarding or production incidents. Teams typically measure median and p90 FRT separately for business hours versus 24/7 queues.",
      "Careful teams exclude generic 'we received your ticket' auto-acknowledgments from FRT and measure only genuine answers—tracking AI-answered and human-escalated threads distinctly so averages are not distorted.",
    ],
    whyItMatters:
      "Fast, grounded initial responses calm urgent issues early and prevent customers from opening duplicate threads across email, chat, and Slack.",
    howPlatformHandlesIt: `${name} combines instant grounded AI replies with SLA policies, live presence, macros, and reporting dashboards that track response and reopen times cleanly.`,
    relatedSlugs: ["sla-policy", "csat", "resolution-rate", "shared-inbox"],
    learnMoreHref: "/guides/support-metrics-for-product-teams",
  },
  {
    slug: "grounding",
    term: "Grounding",
    category: "AI Architecture",
    shortDefinition:
      "Constraining an AI model's output strictly to verified facts retrieved from authorized documentation, live product records, or approved tool outputs rather than pretrained memory.",
    deepDive: [
      "Large language models are trained to predict plausible continuations, which makes them fluent even when they do not know your product's current limits, pricing, or UI layout.",
      "Grounding anchors generation in concrete evidence fetched at query time: public help articles, changelog releases, status incidents, snippets, and live read-only lookups. Combined with a hard retrieval gate and citation verification, grounding prevents plausible-sounding fiction.",
    ],
    whyItMatters:
      "Customers judge support accuracy harshly—one hallucinated feature or wrong billing policy erodes confidence across every future interaction.",
    howPlatformHandlesIt: `${name} enforces grounding across three layers: audience-scoped hybrid retrieval, a hard retrieval gate that blocks generation when zero qualifying sources exist, and a post-LLM citation guard.`,
    relatedSlugs: [
      "retrieval-gate",
      "citation-guard",
      "hallucination-prevention",
      "hybrid-retrieval",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "guidance-rules",
    term: "Guidance Rules",
    category: "Safety & Evals",
    shortDefinition:
      "Structured, plain-language workspace policies that shape how an AI support agent communicates—covering tone, response length, terminology, formatting, and brand boundaries.",
    deepDive: [
      "Two companies with identical documentation often expect completely different support styles. A developer infrastructure tool may want terse answers with code blocks and links, while a consumer app may prefer warm, step-by-step explanations.",
      "Guidance rules give non-engineers an organized, versionable way to define communication preferences and behavioral constraints without editing raw system prompts or risking regressions across unrelated policies.",
    ],
    whyItMatters:
      "Clear guidance rules keep automated answers aligned with your brand voice and operational policies as your team and product evolve.",
    howPlatformHandlesIt: `${name} supports up to 100 structured guidance rules per workspace alongside tone, length, and decline-topic controls that apply consistently across customer agent channels.`,
    relatedSlugs: [
      "procedures-skills",
      "decline-policy",
      "ai-customer-agent",
      "ai-evals",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "hallucination-prevention",
    term: "Hallucination Prevention",
    category: "Safety & Evals",
    shortDefinition:
      "The architectural combination of retrieval gating, source freshness, citation verification, confidence thresholds, and decline policies that stops an AI agent from inventing unverified claims.",
    deepDive: [
      "Prompting a model to 'never hallucinate' is insufficient on its own. Hallucinations arise most often from missing docs, contradictory legacy articles, weak retrieval chunks, or pressure to answer when no source covers the question.",
      "Reliable hallucination prevention tackles every stage of the pipeline: clean single-topic articles, live indexing of changelog and status pages, blocking generation when retrieval comes up empty, verifying post-LLM citations, and escalating gracefully whenever confidence drops below threshold.",
    ],
    whyItMatters:
      "Preventing fabricated instructions, phantom settings, or unauthorized promises is the baseline requirement for deploying AI in customer-facing channels.",
    howPlatformHandlesIt: `${name} combines hard retrieval gating, audience-scoped indexing, post-LLM citation guards, quote-only and always-handoff policies, and pre-auto eval gates to stop ungrounded replies before they send.`,
    relatedSlugs: ["grounding", "retrieval-gate", "citation-guard", "ai-evals"],
    learnMoreHref: "/guides/ai-support-agent-on-your-own-docs",
  },
  {
    slug: "help-center",
    term: "Help Center",
    category: "Support Operations",
    shortDefinition:
      "A searchable, organized library of customer-facing documentation, FAQs, and troubleshooting guides that powers both human self-service and AI support grounding.",
    deepDive: [
      "A well-structured help center does double duty: customers who prefer self-service find answers immediately via search or the in-app widget, and the AI customer agent relies on those exact articles as its authoritative source of truth.",
      "High-performing help centers organize focused, single-topic articles into clear collections, track zero-result searches to uncover missing topics, and monitor article freshness so outdated instructions do not mislead either readers or models.",
    ],
    whyItMatters:
      "Every gap or contradiction in your help center multiplies across both self-service visitors and AI-generated replies.",
    howPlatformHandlesIt: `${name} includes a multi-language help center on your custom domain with search insights, article freshness tracking, in-widget search, and automatic indexing into the grounded AI customer agent.`,
    relatedSlugs: [
      "knowledge-gap",
      "customer-portal",
      "grounding",
      "hybrid-retrieval",
    ],
    learnMoreHref: "/product/help-center",
  },
  {
    slug: "human-in-the-loop",
    term: "Human-in-the-Loop (HITL)",
    category: "Safety & Evals",
    shortDefinition:
      "An operational pattern where AI drafts responses or prepares tool actions, while an authorized human teammate reviews and approves before customer delivery or external state mutation.",
    deepDive: [
      "Full autonomy is rarely the right starting point for sensitive workflows. Human-in-the-loop designs let AI handle the heavy lifting—searching docs, reading long thread history, extracting parameters, and preparing a structured call—while keeping final judgment with a person.",
      "In customer support, HITL shows up in three high-value places: draft-mode reply queues during rollout, teammate copilot suggestions on complex tickets, and pending action approvals for write tools like refunds or role changes.",
    ],
    whyItMatters:
      "HITL captures most of the speed benefit of AI automation while preserving strict human accountability for irreversible or high-trust actions.",
    howPlatformHandlesIt: `${name} builds HITL directly into every layer: draft-mode AI review queues, teammate copilot drafts, and single-use pending action approval tokens for remote MCP write tools.`,
    relatedSlugs: [
      "pending-action-approval",
      "draft-mode-ai",
      "copilot-agent-assist",
      "escalation-policy",
    ],
    learnMoreHref: "/blog/remote-mcp-connectors-with-human-approvals",
  },
  {
    slug: "hybrid-retrieval",
    term: "Hybrid Retrieval",
    category: "AI Architecture",
    shortDefinition:
      "Combining lexical keyword search (exact tokens, error codes, flag names) with dense vector semantic search to find the most relevant knowledge passages for a query.",
    deepDive: [
      "Pure vector embeddings excel at paraphrased conceptual questions ('how do I stop paying for extra people?') but frequently miss exact identifiers like HTTP error codes (`ERR_DKIM_MISMATCH`), API header names, or specific plan numbers.",
      "Pure keyword search has the opposite blind spot: it nails exact strings but struggles when a customer uses different words than your documentation. Hybrid retrieval scores and merges both signals, filtered strictly by audience visibility (`public` vs `team`), delivering significantly higher recall and precision.",
    ],
    whyItMatters:
      "Better retrieval is the single highest-leverage improvement in RAG quality—even the best language model cannot write a right answer if the right paragraph was never retrieved.",
    howPlatformHandlesIt: `${name} uses audience-scoped hybrid lexical and vector retrieval across help center articles, uploaded docs/PDFs, crawled web sources, snippets, changelog entries, and status updates.`,
    relatedSlugs: [
      "agentic-rag",
      "retrieval-gate",
      "grounding",
      "knowledge-gap",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "involvement-rate",
    term: "Involvement Rate",
    category: "Metrics & Pricing",
    shortDefinition:
      "The percentage of total incoming support conversations in which an AI customer agent participated—whether it resolved the thread autonomously or escalated to a teammate.",
    deepDive: [
      "Involvement rate measures reach: how much of your incoming queue enters the AI pipeline across enabled channels versus bypassing automation entirely (such as VIP-only mailboxes or disabled channels).",
      "Comparing involvement rate against resolution rate reveals where improvement effort belongs. Low involvement with high resolution means you can safely expand channel coverage; high involvement with low resolution points to missing documentation, weak procedures, or overly broad routing.",
    ],
    whyItMatters:
      "Separating involvement from resolution gives support leads an honest diagnostic funnel instead of a single blurred percentage.",
    howPlatformHandlesIt: `${name} breaks out AI involvement rate, resolution rate, escalation reasons, and tool call success inside workspace AI performance analytics.`,
    relatedSlugs: [
      "resolution-rate",
      "deflection-rate",
      "knowledge-gap",
      "csat",
    ],
    learnMoreHref: "/guides/support-metrics-for-product-teams",
  },
  {
    slug: "knowledge-gap",
    term: "Knowledge Gap",
    category: "Support Operations",
    shortDefinition:
      "A recurring customer question or troubleshooting scenario that lacks clear, up-to-date documentation—causing failed searches, AI escalations, and repetitive manual replies.",
    deepDive: [
      "Knowledge gaps surface in three places: help center searches that return zero results, AI conversations that trip the retrieval gate and escalate, and closed support threads where a teammate had to explain an undocumented detail from memory.",
      "Closing knowledge gaps systematically turns daily support volume into compounding documentation leverage—every newly published snippet or article resolves future occurrences across both self-service and AI.",
    ],
    whyItMatters:
      "Fixing the top ten knowledge gaps each month routinely lifts AI resolution quality more than switching models or rewriting prompts.",
    howPlatformHandlesIt: `${name} automatically extracts unanswered questions from closed threads into the Teach knowledge-suggestions loop so teammates can review, refine, and publish new snippets or help articles in one click.`,
    relatedSlugs: [
      "help-center",
      "retrieval-gate",
      "resolution-rate",
      "grounding",
    ],
    learnMoreHref: "/product/help-center",
  },
  {
    slug: "macro",
    term: "Macro",
    category: "Support Operations",
    shortDefinition:
      "A one-click reusable workflow bundle inside a shared inbox that inserts a reply template and simultaneously applies structured ticket actions such as tags, status changes, assignee routing, or priority updates.",
    deepDive: [
      "Whereas a canned response only pastes text, a macro eliminates the five repetitive clicks that follow almost every routine reply—tagging the category, assigning to billing, setting status to pending, or snoozing until tomorrow.",
      "Macros keep reporting data clean because teammates do not forget to apply tags or update statuses during peak queue volume.",
    ],
    whyItMatters:
      "Well-designed macros speed up repetitive handling while keeping ticket taxonomy and SLA states consistent across the entire team.",
    howPlatformHandlesIt: `${name} supports workspace macros alongside SLA policies and DAG automation workflows (10 triggers, 14 operators, 7 actions) inside the shared inbox.`,
    relatedSlugs: [
      "canned-response",
      "shared-inbox",
      "sla-policy",
      "collision-detection",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "model-context-protocol-mcp",
    term: "Model Context Protocol (MCP)",
    category: "AI Architecture",
    shortDefinition:
      "An open standard that allows AI agents and coding assistants to discover and invoke external tools, data sources, and workspace APIs through a unified JSON-RPC interface.",
    deepDive: [
      "Before MCP, every support platform or AI framework required bespoke connector code and custom schema glue to talk to internal billing, CRM, or engineering APIs. MCP standardizes tool discovery, parameter schemas, authentication, and invocation across clients and servers.",
      "In modern support platforms, MCP works in two directions: connecting remote MCP servers so your AI customer agent can safely query live business data, and exposing your support workspace itself as an MCP server so developers and coding agents can triage tickets or inspect feedback directly from their IDE.",
    ],
    whyItMatters:
      "Open protocol support eliminates vendor lock-in for custom integrations and lets engineering teams expose internal APIs once for both internal tools and support agents.",
    howPlatformHandlesIt: `${name} supports up to 100 remote MCP connectors with OAuth/encrypted credentials and per-tool approval policies (lookup, ask, auto_write, disabled), and also publishes its own 22+ tool MCP server.`,
    relatedSlugs: [
      "pending-action-approval",
      "procedures-skills",
      "agentic-rag",
      "api-key-scoping",
    ],
    learnMoreHref: "/blog/remote-mcp-connectors-with-human-approvals",
  },
  {
    slug: "multi-brand-support",
    term: "Multi-Brand Support",
    category: "Support Operations",
    shortDefinition:
      "Operating separate customer-facing portals, help centers, email sending domains, feedback boards, and widgets for multiple products or client brands from a single unified teammate workspace.",
    deepDive: [
      "SaaS studios, multi-product companies, and digital agencies often staff one central support team across several distinct brands. Running completely separate helpdesk accounts forces teammates to switch tabs constantly and pay duplicate subscriptions.",
      "True multi-brand support keeps teammates in one fast inbox while enforcing strict outward isolation: distinct custom domains, brand-specific DKIM email headers, brand-scoped AI retrieval, and isolated widget styling so Brand A customers never see Brand B artifacts.",
    ],
    whyItMatters:
      "Multi-brand architecture lowers operational overhead for teams while protecting customer trust and brand separation.",
    howPlatformHandlesIt: `${name} Business and Enterprise plans support multi-brand portals, custom domains, brand-scoped DKIM domains, and scoped AI knowledge backed by PostgreSQL Row-Level Security.`,
    relatedSlugs: [
      "row-level-security-rls",
      "dkim-sending-domain",
      "customer-portal",
      "verified-identity-jwt",
    ],
    learnMoreHref: "/blog/multi-brand-portals-without-workspace-leakage",
  },
  {
    slug: "outcome-based-pricing",
    term: "Outcome-Based Pricing",
    category: "Metrics & Pricing",
    shortDefinition:
      "A SaaS AI billing model that charges a fixed fee (commonly $0.99) for every conversation classified as resolved by an AI support agent, typically on top of per-seat platform subscriptions.",
    deepDive: [
      "Outcome-based pricing gained traction because buyers initially feared paying for AI bots that failed to resolve tickets. However, once an AI agent reaches 50–70% resolution on a growing customer base, $0.99 per resolution rapidly eclipses underlying LLM token costs by an order of magnitude or more.",
      "It also introduces billing friction and disputes over what counts as an 'outcome'—such as whether a user who stopped replying after a generic answer truly had their problem solved.",
    ],
    whyItMatters:
      "Evaluating total 12-to-36-month cost at your projected ticket volume—not just launch-month volume—often reveals huge savings from flat tiers and BYOK models.",
    howPlatformHandlesIt: `${name} uses transparent flat tiers ($10 Starter, $40 Growth, $120 Business) with 1,000 to 20,000 included AI replies, unlimited teammates from Growth up, $10 per 1,000 extra replies, and $0 unlimited BYOK AI.`,
    relatedSlugs: [
      "byok-ai",
      "resolution-rate",
      "deflection-rate",
      "ai-customer-agent",
    ],
    learnMoreHref: "/blog/flat-pricing-and-byok-vs-per-outcome-ai",
  },
  {
    slug: "pending-action-approval",
    term: "Pending Action Approval",
    category: "Safety & Evals",
    shortDefinition:
      "A human-in-the-loop checkpoint where an AI agent proposes an external write operation with exact arguments and waits for an authorized teammate to approve or deny execution via a single-use token.",
    deepDive: [
      "Allowing an autonomous agent to inspect an order or invoice is low risk; letting it issue refunds, extend subscriptions, or change account permissions without oversight creates severe financial and security exposure.",
      "With pending action approval, the agent prepares the exact structured tool call, pauses execution, and renders a clear preview inside the inbox. A teammate inspects the diff and clicks approve (bound to a single-use token for that exact payload) or denies it cleanly.",
    ],
    whyItMatters:
      "Pending approvals unlock real operational automation across billing and internal systems without surrendering write control to probabilistic model outputs.",
    howPlatformHandlesIt: `${name} enforces ask-policy tools across remote MCP connectors using single-use approval tokens, argument previews in the inbox, and full audit logging upon execution.`,
    relatedSlugs: [
      "human-in-the-loop",
      "model-context-protocol-mcp",
      "procedures-skills",
      "api-key-scoping",
    ],
    learnMoreHref: "/blog/remote-mcp-connectors-with-human-approvals",
  },
  {
    slug: "procedures-skills",
    term: "Procedures & Skills",
    category: "AI Architecture",
    shortDefinition:
      "Named, natural-language operational playbooks with explicit activation criteria and scoped tool allowlists that guide an AI agent through multi-step support workflows.",
    deepDive: [
      "Complex support scenarios—like troubleshooting webhook failures, verifying refund eligibility, or collecting bug reproduction steps—require consistent multi-step logic that a single help article does not express.",
      "Procedures (also called skills) define when a workflow should activate (`whenToUse`), what information to gather or verify step by step (`instructions`), and which specific tools are permitted (`allowedTools`), keeping tool usage focused and predictable.",
    ],
    whyItMatters:
      "Structured procedures turn institutional team knowledge into repeatable, auditable workflows that both AI customer agents and teammate copilots follow consistently.",
    howPlatformHandlesIt: `${name} supports up to 100 named skills per workspace with explicit whenToUse triggers, step-by-step instructions, scoped tool allowlists, and per-agent assignment across customer agent and copilot.`,
    relatedSlugs: [
      "agentic-rag",
      "guidance-rules",
      "model-context-protocol-mcp",
      "pending-action-approval",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "public-roadmap",
    term: "Public Roadmap",
    category: "Feedback & Product",
    shortDefinition:
      "A customer-visible view of planned, in-progress, and recently shipped product initiatives linked directly to customer feedback posts and engineering work.",
    deepDive: [
      "A strong public roadmap communicates direction without making brittle date promises. Organizing initiatives into clear stages—such as Planned, In Progress, and Shipped—shows customers their feedback is heard while setting realistic expectations.",
      "When the roadmap shares live records with the feedback board and engineering project boards, status updates stay accurate automatically rather than decaying into an outdated marketing page.",
    ],
    whyItMatters:
      "Visible progress cuts down repetitive 'any update on this?' tickets and strengthens buyer confidence during sales evaluations.",
    howPlatformHandlesIt: `${name} links feedback posts directly to your public roadmap, engineering project boards, and verified releases so roadmap progress stays synchronized with real delivery.`,
    relatedSlugs: [
      "feedback-board",
      "verified-release",
      "changelog-automation",
      "customer-portal",
    ],
    learnMoreHref: "/product/roadmap-changelog",
  },
  {
    slug: "quote-only-policy",
    term: "Quote-Only Policy",
    category: "Safety & Evals",
    shortDefinition:
      "A strict AI grounding mode requiring the customer agent to answer designated topics exclusively using verbatim, cited excerpts from approved documentation without paraphrasing or extrapolation.",
    deepDive: [
      "Paraphrasing is helpful for casual UI walkthroughs, but on sensitive subjects—such as SLA commitments, security certifications, warranty language, or refund windows—changing even one qualifier can create an unintended obligation.",
      "Under a quote-only policy, the post-LLM citation guard verifies that the generated answer adheres strictly to approved retrieved text; if no exact policy text matches, the conversation escalates to a human.",
    ],
    whyItMatters:
      "Quote-only enforcement lets teams automate answers to recurring policy questions without risking subtle wording drift.",
    howPlatformHandlesIt: `${name} provides quote_only alongside always_handoff in workspace decline policies, verified deterministically both at runtime and during pre-launch eval runs.`,
    relatedSlugs: [
      "decline-policy",
      "always-handoff-policy",
      "citation-guard",
      "grounding",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "resolution-rate",
    term: "Resolution Rate",
    category: "Metrics & Pricing",
    shortDefinition:
      "The percentage of AI-involved support conversations that conclude with the customer's question genuinely answered—without requiring a human escalation or reopening shortly afterward.",
    deepDive: [
      "Resolution rate is a stricter, more honest metric than raw deflection rate. A conversation counts as resolved only when the AI provided a grounded answer and the customer did not need to escalate, reopen, or abandon in frustration.",
      "Tracking resolution rate by topic, channel, and knowledge source pinpoints exactly where adding one missing help article or configuring one read-only MCP lookup will produce the biggest lift.",
    ],
    whyItMatters:
      "High resolution rate paired with steady CSAT proves automation is genuinely helping customers rather than merely hiding the contact form.",
    howPlatformHandlesIt: `${name} tracks AI resolution rate alongside involvement rate, handoff reasons, reopen rates, and unanswered knowledge gaps inside its reporting suite.`,
    relatedSlugs: [
      "deflection-rate",
      "involvement-rate",
      "csat",
      "knowledge-gap",
    ],
    learnMoreHref: "/guides/support-metrics-for-product-teams",
  },
  {
    slug: "retrieval-gate",
    term: "Retrieval Gate",
    category: "Safety & Evals",
    shortDefinition:
      "A hard pre-generation check that blocks an LLM from answering whenever hybrid search returns zero qualifying, audience-authorized knowledge sources above the relevance threshold.",
    deepDive: [
      "When a customer asks about a topic that is not documented anywhere in your workspace, passing an empty or weakly related context window to an LLM almost guarantees a plausible-sounding guess.",
      "A retrieval gate stops the pipeline deterministically before generation even starts. Zero qualifying sources immediately triggers a clean human handoff (with an internal summary note) and logs the missed topic as a candidate knowledge gap.",
    ],
    whyItMatters:
      "Blocking generation when evidence is missing eliminates the single most common source of AI support hallucinations—and saves unnecessary LLM inference cost.",
    howPlatformHandlesIt: `${name} runs a hard retrieval gate directly after audience-scoped hybrid retrieval in the customer agent pipeline and verifies zero-retrieval handoff behavior in pre-auto evals.`,
    relatedSlugs: [
      "hybrid-retrieval",
      "grounding",
      "citation-guard",
      "hallucination-prevention",
    ],
    learnMoreHref: "/product/ai",
  },
  {
    slug: "row-level-security-rls",
    term: "Row-Level Security (RLS)",
    category: "Security & Platform",
    shortDefinition:
      "A PostgreSQL database-engine control that enforces per-row tenant isolation policies directly on every query and mutation, preventing cross-workspace data leakage even if application code omits a filter.",
    deepDive: [
      "In multi-tenant SaaS backends that rely purely on application-level `WHERE workspace_id = ?` filters, a single forgotten predicate in a new endpoint, background job, or search query can expose one customer's data to another.",
      "PostgreSQL Row-Level Security moves tenant enforcement into the database layer itself. Each request binds an explicit transaction-scoped workspace identity, and PostgreSQL silently refuses to read or write any row outside that tenant policy.",
    ],
    whyItMatters:
      "Database-enforced isolation provides true defense in depth for customer emails, private notes, API credentials, and multi-brand portals.",
    howPlatformHandlesIt: `${name} enforces PostgreSQL Row-Level Security across workspace-scoped support, AI, and feedback tables, backed by automated cross-workspace isolation tests.`,
    relatedSlugs: [
      "multi-brand-support",
      "api-key-scoping",
      "back-channel-logout",
      "verified-identity-jwt",
    ],
    learnMoreHref: "/blog/multi-brand-portals-without-workspace-leakage",
  },
  {
    slug: "shared-inbox",
    term: "Shared Inbox",
    category: "Support Operations",
    shortDefinition:
      "A collaborative workspace where an entire team manages customer conversations from web chat, email, portals, and issue trackers in one queue with assignments, internal notes, SLAs, and collision protection.",
    deepDive: [
      "Forwarding `support@` emails into personal inboxes breaks down as soon as two people answer customers. Nobody knows who replied, internal discussion spills into messy CC chains, and customer history disappears whenever someone leaves.",
      "A modern shared inbox unifies omnichannel threads with customer context, private teammate notes, live collision detection, macros, AI copilot drafts, and direct links to feedback posts and engineering tasks.",
    ],
    whyItMatters:
      "A fast, unified inbox keeps support, product, and engineering aligned around real customer conversations without duplicate replies or lost context.",
    howPlatformHandlesIt: `${name} unifies web widget chat, two-way email, customer portal, and GitHub issues into one shared inbox with unlimited teammates starting on Growth ($40/month).`,
    relatedSlugs: [
      "collision-detection",
      "macro",
      "sla-policy",
      "copilot-agent-assist",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "sla-policy",
    term: "SLA Policy",
    category: "Support Operations",
    shortDefinition:
      "Formal response and resolution time targets—often segmented by customer plan tier, priority, and business hours—that trigger warnings and escalations before commitments are missed.",
    deepDive: [
      "Service Level Agreement (SLA) policies translate contractual or internal support promises (such as 1-hour first response for urgent Enterprise tickets or 24-hour response for standard inquiries) into live countdown timers inside the inbox.",
      "Effective SLA engines account for business-hour calendars, pause cleanly while waiting on a customer reply, and trigger automated escalations or notifications before a breach occurs.",
    ],
    whyItMatters:
      "Enforced SLA policies protect enterprise renewals and give support leads clear visibility into queue health before response times slip.",
    howPlatformHandlesIt: `${name} includes configurable SLA policies alongside macros and DAG automation workflows on Business and Enterprise plans, with reporting on response and resolution performance.`,
    relatedSlugs: [
      "first-response-time",
      "escalation-policy",
      "shared-inbox",
      "macro",
    ],
    learnMoreHref: "/product/inbox",
  },
  {
    slug: "status-page",
    term: "Status Page",
    category: "Support Operations",
    shortDefinition:
      "A dedicated public or private page displaying real-time operational health across product components, scheduled maintenance windows, and active incident updates.",
    deepDive: [
      "During an outage or degraded third-party dependency, proactive status communication cuts duplicate 'is it down?' tickets dramatically and reassures customers that engineering is actively resolving the issue.",
      "When the status page lives inside the same workspace as the help center and AI customer agent, active incidents automatically inform both widget visitors and automated AI responses—preventing the bot from telling a customer to 'try clearing your cache' during a known outage.",
    ],
    whyItMatters:
      "Transparent incident communication protects customer trust under pressure and keeps support queues focused on genuinely unique impact.",
    howPlatformHandlesIt: `${name} includes a built-in status page on every plan, linked directly to your customer portal, embeddable widget, and AI customer agent knowledge index.`,
    relatedSlugs: [
      "customer-portal",
      "help-center",
      "ai-customer-agent",
      "multi-brand-support",
    ],
    learnMoreHref: "/product/status",
  },
  {
    slug: "verified-identity-jwt",
    term: "Verified Identity (JWT)",
    category: "Security & Platform",
    shortDefinition:
      "Using a server-signed JSON Web Token (such as HS256) to cryptographically prove a logged-in customer's identity inside an embedded support widget or portal so attackers cannot spoof another user's email.",
    deepDive: [
      "If an embedded chat widget trusts a plain `email` or `userId` passed from browser JavaScript, any visitor can open DevTools, swap in someone else's email address, and read private conversation history or trigger authenticated lookups.",
      "With JWT verified identity, your backend signs a short-lived token containing the user's canonical ID and email using a workspace secret that never reaches the browser. The support API verifies the signature before unlocking conversation history or account-scoped tools.",
    ],
    whyItMatters:
      "Cryptographic identity verification is essential whenever an embedded widget exposes past tickets, private feedback, or MCP-backed account lookups.",
    howPlatformHandlesIt: `${name} supports HS256 JWT verified identity across its embeddable web widget, native mobile SDKs (Swift, Android, Flutter, React Native), and customer portal.`,
    relatedSlugs: [
      "row-level-security-rls",
      "api-key-scoping",
      "customer-portal",
      "multi-brand-support",
    ],
    learnMoreHref: "/security",
  },
  {
    slug: "verified-release",
    term: "Verified Release",
    category: "Feedback & Product",
    shortDefinition:
      "A confirmed production deployment grouping completed engineering tasks and linked customer feedback posts—serving as the authoritative trigger for changelog announcements and customer follow-ups.",
    deepDive: [
      "Marking an engineering issue 'Done' when a pull request merges is not the same as shipping to customers; the change might still be in staging, behind a feature flag, or queued for a weekly release train.",
      "A verified release separates internal code completion from external customer availability. Only after the release is verified live do linked roadmap items flip to Shipped, changelog entries publish, and requesting customers receive follow-up notifications.",
    ],
    whyItMatters:
      "Verifying releases before notifying customers eliminates premature 'I still don't see it' bounce-back tickets and makes closing the feedback loop effortless.",
    howPlatformHandlesIt: `${name} connects inbox conversations, feedback posts, and project tasks to verified releases so teams draft release notes and notify every customer who asked the moment a fix is genuinely live.`,
    relatedSlugs: [
      "changelog-automation",
      "feedback-board",
      "public-roadmap",
      "duplicate-feedback-merging",
    ],
    learnMoreHref: "/blog/closing-the-loop-from-ticket-to-verified-release",
  },
];

export const glossaryBySlug: Record<string, GlossaryTerm> = Object.fromEntries(
  glossaryTerms.map((entry) => [entry.slug, entry]),
);

export function getGlossaryTerm(slug: string): GlossaryTerm | undefined {
  return glossaryBySlug[slug];
}

export function glossaryPath(slug: string): string {
  return `/glossary/${slug}`;
}

export function glossaryAlphabet(): string[] {
  return Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
}
