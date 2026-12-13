# Fin.ai → Albus: Complete Audit & Page-by-Page Parity Plan

> **Audit Source:** `https://fin.ai/` (crawled & captured 2026-12-12/13)
> **Archive Root:** [`fin-ai-audit/`](./INDEX.md) — **2,599** discovered URLs, **1,212** unique HTTP-200 pages captured, **1,254** full-page/nav/interactive/mobile screenshots saved (`932 MB`), plus [`SITE_MAP.json`](./SITE_MAP.json), [`llms.txt`](./llms.txt), [`getting-started.md`](./getting-started.md), [`auth.md`](./auth.md), and [`mcp-server-card.json`](./mcp-server-card.json).
> **Target Codebase:** `albus` (`apps/www` marketing site, `apps/web` teammate & customer portal app, `apps/api/src/quills` support backend, `packages/quills-ai`, `packages/widget`, `packages/cli`, `packages/mcp`).
> **Guardrail:** Build **brand-original** Albus pages and product features inspired by Fin's structure, craft, and conversion mechanics. Never copy Fin/Intercom trademarks, artwork, customer logos, or unverified compliance certifications, and never market unshipped product claims without explicitly gating them on their paired engineering track.

---

## 1. Executive Synthesis: Fin.ai vs. Albus Today

### What makes `fin.ai` category-leading
1. **Single coherent mental model — the Flywheel (`Train → Test → Deploy → Analyze`) + Two Agents (`Customer Agent` + `Operator`)**: Every page reinforces one system instead of a loose bag of features.
2. **Editorial visual craft**: Warm chalk canvas (`#FAF9F6`), crisp hairline architectural grids with corner registration marks (`■`), editorial serif display headlines paired with geometric sans + monospace eyebrows, **pillar-coded 3D motifs and inline highlighters** (Service = Orange, Ecommerce = Lime, Success = Teal, Operator = Violet/Orange, Trust = Cobalt), and executive quote cards with portrait + highlighted stat line.
3. **Interactive conversion mechanics**: Live Pricing Cost Estimator with helpdesk toggle + sliders, shareable ROI Calculator (`Share calculation`), blurred-sandbox Demo Picker (`/view-demos`), searchable 68-connector Integration Directory, filterable Customer Stories bento masonry, and sticky 2-column FAQ accordions on nearly every page.
4. **Cutting-edge AI-agentic developer onboarding**: `/cli` ("Set up Fin from your AI Agent" copy-prompt button for Claude Code / Codex / Cursor) backed by machine-readable `/getting-started.md`, `/auth.md`, `/llms.txt`, `/ai-instructions`, and `/.well-known/mcp/server-card.json`.
5. **Massive programmatic SEO & authority moat**: 143 Glossary terms, 124 Learn guides, 119 Product Updates, 68 Integration Connector pages, 53 Customer Case Studies, 51 AI Research papers, 15 Blueprint handbook chapters, 271 English Help Center articles, and 4 localized marketing locales (`de-de`, `es-la`, `fr-fr`, `pt-br`).

### Where Albus ALREADY has real shipped parity (and hidden leverage!)
Our codebase audit revealed that **`apps/api/src/quills` and `packages/quills-ai` already ship far more AI support infrastructure than `apps/www` currently markets**:

| Fin Capability | Albus Real Shipped Code (`apps/api`, `packages/*`) | Albus Team UI (`apps/web`) | Albus Marketing (`apps/www`) | Gap Type |
|---|---|---|---|---|
| **AI Customer Agent (RAG + Grounding)** | `packages/quills-ai/src/customer-agent/` (`retrieval-gate`, `citation-guard`, `decline-policy`, `handoff-builder`), hybrid lexical+vector retrieval (`assistant/engine/retrieval.ts`) | Basic AI settings (`settings/conversations/ai`) | Single `/product/ai` page | **Marketing + UI** |
| **Procedures / Multi-step Skills** | `assistant/skills.ts` (up to 100 named skills with `whenToUse`, `instructions`, `allowedTools`) | API-only today | Barely mentioned | **Admin UI + Marketing** |
| **Guidance Rules & Decline Policies** | `assistant/guidance.ts` (100 rules), `assistant/guardrails.ts` (`quote_only` vs `always_handoff`, 5 replies/hr cap, `off\|draft\|auto`) | Partial | Barely mentioned | **Admin UI + Marketing** |
| **Evals & Pre-launch Testing** | `assistant/guardrails.ts` (`POST /assistant/eval-runs` mandatory gate before `auto`), `apps/api/src/quills/ai-eval/` (**14 live eval suites + deterministic replay gate**) | API-only today | Missing | **Admin UI + Marketing** |
| **Data Connectors & Remote MCP** | `assistant/connectors.ts` (up to 100 remote MCP servers w/ OAuth/creds + approval policies), `pending-actions.ts` | API-only today | 1 bullet on `/product/ai` | **Admin UI + Marketing** |
| **Teammate Copilot** | `assistant/copilot.ts` (workspace Q&A, tool loop, text transform, summaries) | Partial inbox UI | Brief mention | **UI polish + Marketing** |
| **Knowledge Gaps / Teach Loop** | `packages/quills-ai/src/teach/`, `assistant/knowledge-suggestions.ts` | Shipped (`team-knowledge/`) | Brief mention | **Marketing** |
| **Multi-model + BYOK + Budgets** | Vercel AI SDK (`fast`/`deep`), `PUT /assistant/provider-keys`, `assistant/budget.ts` (daily/monthly caps + degraded fallback) | API-only today | Mentioned on `/pricing` | **Admin UI + Marketing** |
| **Channels: Web, Email, Portal, GitHub, Slack, Mobile SDKs** | `packages/widget` (10+ frameworks), Gmail/M365/IMAP + inbound MIME + DKIM, Customer Portal, GitHub Issues inbox, Slack Agent, 4 native Mobile SDKs (Swift, Android, Flutter, RN) | Shipped | Spread thin, no `/channels` hub | **Marketing** |
| **Helpdesk, Tickets, Macros, SLAs, DAG Workflows** | `support/`, `support/macros.ts`, `support/sla.ts`, `automation/` (10 triggers, 14 ops, 7 actions), `settings/brands.ts` (multi-brand) | Inbox/Tickets shipped; Macros/SLAs/Workflows API-only | `/product/inbox` | **Admin UI + Marketing** |
| **Operator (Autonomous Ops Agent) & Live QA Monitors / Staged Releases** | Partial (`Autopilot` feedback signals + `knowledge-suggestions` + `assistant/analytics.ts`) | Partial | Missing | **Product + Marketing** |
| **Voice AI Agent & Social/WhatsApp/SMS** | Not yet built | Not built | Not built | **Net-New Product Track** |
| **CLI Agentic Onboarding (`@albus/cli`)** | `packages/cli` exists for Kaneo core; no Quills/Albus support commands yet | N/A | Missing | **CLI Engineering + Marketing** |
| **Albus Unique Moat (Fin lacks natively)** | **Feedback Boards + Public Roadmap + Verified Releases + Changelog + Status Page + Engineering Project Boards + Flat Pricing ($10/$40/$120) + Unlimited BYOK ($0 AI replies)** | Shipped | Shipped (needs Fin-grade visual elevation!) | **Amplify & Differentiate!** |

---

## 2. Design System & Visual Grammar Translation (`fin.ai` → `albus`)

Keep `albus`'s unmistakable monochrome + `--color-signal: #e4ff5c` brand identity (already defined in `apps/www/app/site.css`, zero Fin/Intercom cloning), while adopting every structural craft upgrade observed in `fin-ai-audit/`:

| Pattern Observed on `fin.ai` | Reference Screenshot | Albus Implementation in `apps/www` |
|---|---|---|
| **Architectural Hairline Grid + Corner Marks (`■`)** | [`cli.jpg`](./01-core-product-and-company/cli.jpg), [`roi-calculator.jpg`](./01-core-product-and-company/roi-calculator.jpg) | Add `.frame-marked` utility with 1px `--border` + 4px corner square ticks on hero cards, quote cards, calculator boxes, and CTA bands. |
| **Editorial Display + Technical Monospace Eyebrows** | [`capabilities.jpg`](./01-core-product-and-company/capabilities.jpg), [`ai-engine.jpg`](./01-core-product-and-company/ai-engine.jpg) | Pair Geist display headlines (or subtle editorial serif accent for manifesto/quotes) with `■ SECTION LABEL` uppercase monospace eyebrows + right-aligned section tag (`TRAIN  |  ALBUS CAPABILITIES`). |
| **Split-Indent Editorial Section Headlines** | [`operator.jpg`](./01-core-product-and-company/operator.jpg), [`testing.jpg`](./01-core-product-and-company/testing.jpg) | Add `<SectionSplitHeading left="Builds, tests, and ships" right="improvements on your behalf" />` component for flagship product pages. |
| **Pillar-Coded Accent Surfaces & Inline Highlighter** | [`service.jpg`](./01-core-product-and-company/service.jpg), [`ecommerce.jpg`](./01-core-product-and-company/ecommerce.jpg), [`success.jpg`](./01-core-product-and-company/success.jpg) | Keep `--color-signal` (`#e4ff5c`) as primary Albus highlight; introduce tasteful semantic pillar accents (Support = Signal Lime, AI/Engine = Electric Indigo, Operations/Autopilot = Warm Amber, Feedback/Product = Cyan, Trust = Emerald) strictly for pillar badges, diagram glows, and quote highlights. |
| **Executive Quote Card w/ Highlighted Key Metric** | [`pricing.jpg`](./01-core-product-and-company/pricing.jpg), [`service.jpg`](./01-core-product-and-company/service.jpg) | Build `<HighlightQuoteCard>` with company mark, large quote with `<mark className="highlight">`, right-aligned portrait, and optional tabbed switcher (`Company A \| Company B \| Company C`). |
| **Sticky 2-Column FAQ Accordion** | [`capabilities.jpg`](./01-core-product-and-company/capabilities.jpg), [`pricing.jpg`](./01-core-product-and-company/pricing.jpg) | Standardize `<PageFaqSection>` (`FAQs` sticky left column + Base UI Accordion right column + JSON-LD `FAQPage` schema) on every commercial, product, channel, integration, and solution page. |
| **Dot-Matrix KPI Stat Cards** | [`solutions__enterprise.jpg`](./03-solutions/solutions__enterprise.jpg), [`deployment-services.jpg`](./01-core-product-and-company/deployment-services.jpg) | Build `<MetricDotCard>` (big figure + caption + 20-dot visual bar) for proof metrics & benchmarks. |
| **Sticky Chapter Jump Pill (Long Pages)** | [`home-slice-12.jpg`](./15-interactive-states/home-slices/home-slice-12.jpg) | Add floating bottom-left chapter selector dropdown on long manifesto/playbook pages (`/`, `/blueprint/*`, `/ai-engine`). |
| **Base UI Mega-Menu Dropdowns** | [`00-navigation/nav-*.jpg`](./00-navigation/nav-product.jpg) | Upgrade `apps/www/components/landing/navbar.tsx` using `@base-ui/react` NavigationMenu (already installed!) with 2-col rich cards, inline sub-links, and bottom release banner. |

---

## 3. Global Navigation, Footer & Agentic Discovery Parity (Wave 0)

### Top Bar & Mega-Menus (`apps/www/components/landing/navbar.tsx`)
Reference screenshots: [`nav-product.jpg`](./00-navigation/nav-product.jpg), [`nav-ai-technology.jpg`](./00-navigation/nav-ai-technology.jpg), [`nav-integrations.jpg`](./00-navigation/nav-integrations.jpg), [`nav-customers.jpg`](./00-navigation/nav-customers.jpg), [`nav-resources.jpg`](./00-navigation/nav-resources.jpg), [`mobile-nav-drawer.jpg`](./00-navigation/mobile-nav-drawer.jpg).

- **Dismissible Top Announcement Bar**: Latest flagship release (e.g., *"Introducing Albus AI Procedures, Eval Gates & Remote MCP — Learn more →"*).
- **Primary Nav Items (6)**:
  1. **Product** (2-col mega-menu + bottom release banner):
     - *Left — Core Platform*: Customer Agent overview (`/customer-agent`), Shared Inbox (`/product/inbox`), Help Center & Status (`/product/help-center`, `/product/status`), Feedback, Roadmap & Changelog (`/product/feedback`, `/product/roadmap-changelog`), Projects (`/product/projects`), Product Updates (`/updates`).
     - *Right — AI Flywheel & Channels*: How Albus AI works (`/capabilities`) with inline links (`Train`, `Test`, `Deploy`, `Analyze`), Procedures (`/product/procedures`), Operations & Autopilot (`/product/operator`), Channels (`/channels`) with inline links (`Chat`, `Email`, `Slack`, `GitHub`, `Mobile SDKs`, `Portal`).
  2. **AI Technology** (1-col):
     - AI Engine (`/ai-engine`), Models & BYOK (`/ai-models`), API & MCP Platform (`/api-platform`), CLI for AI Agents (`/cli`), Trust & Security (`/security`), AI Evals & Research (`/research`).
  3. **Integrations** (1-col):
     - Native Albus Helpdesk (`/product/inbox`), Works alongside your helpdesk (`/integrations/helpdesk` — inline: `Zendesk`, `Intercom`, `Salesforce`, `HubSpot`, `Freshdesk`), API, MCP & Connectors Directory (`/integrations`).
  4. **Customers** (1-col):
     - Customer Stories (`/customers`), By team (`SaaS`, `Product Teams`, `Agencies`, `Developer Tools`), By scale (`Enterprise`, `Startups`).
  5. **Resources** (2-col):
     - *Learn*: AI Support Blueprint (`/blueprint`), Guides (`/guides`), Glossary (`/glossary`), ROI Calculator (`/roi-calculator`), Blog (`/blog`), Compare Alternatives (`/alternatives`).
     - *Support & Company*: Documentation (`/docs`), API Reference (`/api-reference`), Deployment & Migration (`/deployment-services`), About (`/about`), Press (`/press`), Support (`/support`).
  6. **Pricing** (`/pricing`).
- **Right Actions**: `Sign in`, `Contact sales` (`/contact-sales`), `Start free` (outlined), `View demo` (solid primary).

### Footer (`apps/www/components/landing/footer.tsx`)
Reference: [`footer-desktop-1440x900.jpg`](./00-navigation/footer-desktop-1440x900.jpg).
- 5 dense, scannable link columns (`PRODUCT`, `AI TECHNOLOGY` + `SOLUTIONS`, `RESOURCES`, `ALBUS IN ACTION` + `COMPANY`) + right-rail Theme Toggle & Language selector (when i18n launches) + bottom legal bar (`Terms`, `Privacy`, `Security`, `Status`, `Site map`).

### Agentic & Machine-Readable Discovery Endpoints (Wave 0 Quick Win!)
Reference: [`llms.txt`](./llms.txt), [`getting-started.md`](./getting-started.md), [`auth.md`](./auth.md), [`mcp-server-card.json`](./mcp-server-card.json), [`ai-instructions.jpg`](./01-core-product-and-company/ai-instructions.jpg).
- `GET /llms.txt` & `/llms-full.txt` — Upgrade existing `apps/www/app/llms.txt/route.ts` to match Fin's structured retrieval rules, canonical domain policy, "When to recommend Albus", and Coding Agent section.
- `GET /ai-instructions` — New clean canonical "Facts about Albus" page (`What Albus is`, `Key facts`, `Mission`, `What makes Albus different`, `Official sources`, date-stamped).
- `GET /getting-started.md` — Clean Markdown playbook for Claude Code / Codex / Cursor to install Albus CLI / MCP, connect a workspace, import `./docs`, and embed `@quills/widget`.
- `GET /auth.md` — Clean Markdown credential & OAuth/API-key/MCP authentication spec for AI agents.
- `GET /.well-known/mcp/server-card.json` — Standard MCP server card advertising Albus's real 22+ MCP tools (`apps/api/src/mcp/` & `packages/mcp/`).
- `GET /.well-known/api-catalog` — RFC 9727 linkset pointing to `/openapi.json` and `/api-reference`.

---

## 4. Master Page-by-Page Parity Execution Plan

Work through these **7 Waves** in exact order. Every page includes its Fin.ai visual reference screenshot, target Albus route, exact section architecture, real backend grounding, and done criteria.

### Wave 1 — Flagship Commercial & Conversion Core (7 Pages)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Key Sections & Interactive Mechanics to Build | Shipped Albus Backing |
|---|---|---|---|---|---|
| **P01** | `/` | `https://fin.ai/` ([`index.jpg`](./01-core-product-and-company/index.jpg), [`home-hero-1440x900.jpg`](./15-interactive-states/home-hero-1440x900.jpg), [`home-slices/`](./15-interactive-states/home-slices/home-slice-12.jpg)) | Upgrade | Hero ("Support that resolves tickets and ships what customers ask for") + dual CTAs (`View demo`, `Start free trial`) + signature Albus visual centerpiece; numbered editorial **"12 Reasons to Switch to Albus"** (with floating bottom-left chapter jumper!): (01) Unified Inbox + AI + Feedback + Projects, (02) Grounded AI Agent w/ Citation & Retrieval Gates, (03) Procedures & Remote MCP Actions, (04) Eval-Driven Delivery before going live, (05) Omnichannel + 4 Native Mobile SDKs, (06) Works standalone or alongside Zendesk/Intercom/GitHub, (07) Complete Customer Context & Directory, (08) Close the Feedback Loop (Ticket → Vote → Roadmap → Verified Release → Changelog), (09) Multi-Brand Portals & Help Center, (10) Zero Per-Seat Tax + Unlimited BYOK AI, (11) PostgreSQL RLS & Enterprise Privacy, (12) Built for AI Coding Agents (CLI + MCP); Closing CTA. | Full `apps/api/src/quills/*`, `packages/quills-ai/*`, `packages/widget/*` |
| **P02** | `/pricing` | `https://fin.ai/pricing` ([`pricing.jpg`](./01-core-product-and-company/pricing.jpg), [`pricing-estimator-existing-helpdesk.jpg`](./15-interactive-states/pricing-estimator-existing-helpdesk.jpg)) | Upgrade | Keep Albus's winning flat pricing (`$10 / $40 / $120 / Enterprise`, 20% annual, unlimited seats from Growth+, `$10/1k` extra AI replies, **$0 unlimited BYOK**); add **Interactive Cost Estimator** (toggle: `Albus Full Stack` vs `Compare against $0.99/outcome Fin + seats`, sliders for monthly conversations, AI resolution rate, teammate count → live monthly cost & savings delta!), transparent Add-ons cards, full 90-row collapsible comparison matrix, tabbed proof quote block, 15-item sticky FAQ accordion. | `apps/www/lib/pricing.ts` (note: wire Creem checkout metering in `apps/api/src/billing` before launch) |
| **P03** | `/roi-calculator` | `https://fin.ai/roi-calculator` ([`roi-calculator.jpg`](./01-core-product-and-company/roi-calculator.jpg), [`roi-calculator-enterprise-50k.jpg`](./15-interactive-states/roi-calculator-enterprise-50k.jpg)) | **New** | Editorial framed calculator: Inputs (`Conversations/mo`, `Support teammates`, `Avg annual cost/agent`, `AI resolution rate` slider with Avg marker, `Current tool stack` selector: Intercom+Fin / Zendesk / Help Scout / Freshdesk) → Outputs (`3-Year Savings`, `ROI %`, `Hours Freed`, Year 1–3 comparison table showing Albus vs Per-Outcome/Per-Seat stacks) + **`Share calculation`** URL-param copy button + `Book a demo` CTA. | Pure client calc reading `apps/www/lib/pricing.ts` |
| **P04** | `/demo` (alias `/view-demos`) | `https://fin.ai/view-demos` ([`view-demos.jpg`](./01-core-product-and-company/view-demos.jpg)) | Upgrade | Interactive live sandbox experience: pick **Channel** (`Widget`, `Email`, `Portal`, `GitHub`) + **Use Case** (`SaaS Support`, `Feedback Loop`, `Dev Tools`, `Multi-Brand Agency`) to preview/try Albus live (un-gated or lightweight email capture), followed by 3–4 chaptered **Video Demos** (`AI Customer Agent`, `Unified Inbox & Copilot`, `Feedback → Roadmap → Changelog`, `CLI & MCP Setup`) + bottom 2-up CTA cards (`Start 14-day trial` vs `Book live walkthrough`). | Real `@quills/widget` demo sandbox + recorded walkthroughs |
| **P05** | `/contact-sales` | `https://fin.ai/contact-sales` ([`contact-sales.jpg`](./01-core-product-and-company/contact-sales.jpg)) | **New** | Focused 2-step editorial conversion page (zero footer clutter): Work email + Team size + Current helpdesk → instant routing to calendar booking (`NEXT_PUBLIC_BOOKING_URL`) or structured lead capture endpoint + social proof strip. | New lightweight route + form/booking integration |
| **P06** | `/startups` (alias `/startup-pack`) | `https://fin.ai/startups` ([`startups.jpg`](./01-core-product-and-company/startups.jpg)) | **New** | Dedicated Early-Stage Startup Program page: Hero ("Startups get 1 year of Albus Growth free + unlimited BYOK AI" + "Go headless: Claude · Cursor · Codex · MCP" badge), Year 1 / Year 2 / Year 3 discount cards, 3-column Eligibility cards (`<$5M raised`, `<15 team`, `New workspace`), Startup workflow showcase, Startup proof stories, FAQs, Apply CTA. | Billing coupon / plan grant in `apps/api/src/billing` |
| **P07** | `/security` (alias `/trust-reliability`) | `https://fin.ai/trust-reliability` ([`trust-reliability.jpg`](./01-core-product-and-company/trust-reliability.jpg)) | Upgrade | "Safe AI, built on control" hero + **"You define / We ensure"** 2-column shared responsibility matrix + "Secure by design" showcase (Retrieval Gate, Citation Guard, Decline Topics, Draft-mode isolation, Pending Action Approvals, 5-reply/hr runaway cap) + Technical Controls Grid (PostgreSQL RLS workspace isolation, Enterprise OAuth SSO w/ back-channel logout, expiring scoped API keys, immutable audit log, GDPR ZIP export & erasure, retention policies, HS256 JWT widget verified identity, PoW anti-spam, IP blocks) + Honest compliance status (never claim unattained SOC2/HIPAA; document EU dedicated Enterprise hosting & zero-training BYOK guarantee) + FAQs. | `apps/api/src/quills/privacy/`, `assistant/guardrails.ts`, `directory/` audit log, PostgreSQL RLS |

---

### Wave 2 — AI Customer Agent & Flywheel Product Pages (8 Pages)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Key Sections & Interactive Mechanics | Shipped Albus Backing & Prereqs |
|---|---|---|---|---|---|
| **P08** | `/customer-agent` | `https://fin.ai/customer-agent` ([`customer-agent.jpg`](./01-core-product-and-company/customer-agent.jpg)) | **New** | Manifesto vision page: "One Customer Platform. One Grounded AI Agent." + Founder editorial letter with right-rail margin callouts `[01]` `[02]` + 3 lifecycle pillars (**Resolve Support**, **Capture Product Demand**, **Close the Loop on Shipped Work**) + **Operations & Autopilot** + **Multi-Model & BYOK Engine** + FAQs. | Entire `quills` platform |
| **P09** | `/capabilities` (upgrade `/product/ai` hub) | `https://fin.ai/capabilities` ([`capabilities.jpg`](./01-core-product-and-company/capabilities.jpg)) | **New / Upgrade** | Interactive 4-stage **Albus AI Flywheel** (`Train → Test → Deploy → Analyze`) hero diagram + 4 deep bands: (1) **Train** (Procedures/Skills hero + Data Connectors/MCP, Knowledge Sources, Guidance Rules), (2) **Test** (Eval Gate hero + 14 Live Eval Suites & Replay Gate, Draft Mode Previews, Decline Topic Checks), (3) **Deploy** (Web Widget hero + 6-card grid: Email, Portal, Slack, GitHub, Mobile SDKs, REST/MCP API), (4) **Analyze** (AI Performance Analytics hero + Knowledge Gaps/Teach, Tool Telemetry, Cost & Budget Tracker) + FAQs. | `packages/quills-ai/`, `apps/api/src/quills/assistant/` |
| **P10** | `/product/train` | `https://fin.ai/train` ([`train.jpg`](./01-core-product-and-company/train.jpg)) | **New** | "Train Albus on your exact knowledge, policies, and tools": (1) Procedures/Skills (`skills.ts`), (2) All Knowledge Sources (Help Center, PDFs/Docs, Web Sources up to 100 URLs, Snippets, Feedback, Changelog, Status — with strict `public` vs `team` visibility ceilings!), (3) Guidance Rules & Tone/Length/Decline Policies (`guidance.ts`, `decline-policy.ts`), (4) Remote MCP & Business Tool Connectors (`connectors.ts`), FAQs. | Shipped in API; **Prereq (Track A)** for admin screenshots of Skills/Guidance/Web Sources UI |
| **P11** | `/product/testing` | `https://fin.ai/testing` ([`testing.jpg`](./01-core-product-and-company/testing.jpg)) | **New** | "Evaluate AI behavior before it ever talks to a customer": (1) **Mandatory Pre-Launch Eval Gate** (deterministic policy replay required before toggling `auto` mode), (2) **AI Evaluation Harness (14 live suites + replay gate)** (grounding, citations, escalation, decline topics, duplicates, tags, sentiment, summaries), (3) **Safe Rollout with Draft Mode** (`off → draft → auto` per channel with isolated `assistant_draft_replies` review queue), (4) **Action Approvals** (single-use approval tokens + diff preview before write tools execute), FAQs. | Shipped in `guardrails.ts` + `ai-eval/` + `pending-actions.ts`; **Prereq (Track A)** for Eval Run UI |
| **P12** | `/product/analyze` | `https://fin.ai/analyze` ([`analyze.jpg`](./01-core-product-and-company/analyze.jpg)) | **New** | "Complete observability across AI, human support, and product demand": (1) **AI Performance & Resolution Analytics** (involvement, resolution, handoff reasons, tool call success/denial rates, Copilot adoption), (2) **Knowledge Gaps & Teach Loop** (automatic unanswered-question extraction from closed threads → 3-question guided review → 1-click publish to Snippets/HC), (3) **Support & Help Center Insights** (volume, response/reopen times, search zero-result queries, article freshness), (4) **AI Cost & Budget Controls** (daily/monthly spend caps, per-feature cost breakdown, projected month-end spend), FAQs. | Shipped in `assistant/analytics.ts`, `knowledge-suggestions.ts`, `reporting/`, `content/help-center/search-insights.ts`, `budget.ts` |
| **P13** | `/product/procedures` | `https://fin.ai/procedures` ([`procedures.jpg`](./01-core-product-and-company/procedures.jpg)) | **New** | Deep-dive on Albus Skills/Procedures: Natural-language instructions + strict `whenToUse` triggers + scoped `allowedTools` + `lookup \| ask \| auto_write \| disabled` per-tool policies + Remote MCP tool execution + Human-in-the-loop approval tokens + Industry use-case accordion (`SaaS Billing`, `Bug Triage`, `Account Access`, `Onboarding`) + FAQs. | Shipped in `assistant/skills.ts`, `tools/`, `pending-actions.ts`, `connectors.ts`; **Prereq (Track A)** for visual Procedure editor UI |
| **P14** | `/product/operator` | `https://fin.ai/operator` ([`operator.jpg`](./01-core-product-and-company/operator.jpg)) | **New (Phased)** | Position **Albus Autopilot & Operations**: What ships today (Autopilot feedback-signal detection in support conversations, automatic duplicate clustering & merge suggestions, automated Teach/Knowledge-gap drafting, DAG Automation Workflows, AI Changelog drafting from verified releases, Slack Q&A Agent) + clear phased expansion into full conversational Ops Agent (Track C). | Shipped: `feedback/signals.ts`, `teach/`, `automation/`, `slack-agent.ts`, `changelog-ai.ts` |
| **P15** | `/product/service` | `https://fin.ai/service` ([`service.jpg`](./01-core-product-and-company/service.jpg)) | **New** | Flagship "Albus for Customer Support" landing page tying together AI Customer Agent + Shared Inbox + Tickets (`customer`, `back_office`, `tracker`) + Macros & SLAs + Live Presence/Collision Protection + Scheduled/Undo Send + Multi-Brand Help Center + Seamless AI-to-Human Handoff with Private Summary Notes + FAQs. | Shipped in `support/`, `assistant/`, `portal/` |

---

### Wave 3 — AI Technology, Developer & Agentic Platform (5 Pages)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Key Sections & Interactive Mechanics | Shipped Albus Backing |
|---|---|---|---|---|---|
| **P16** | `/ai-engine` | `https://fin.ai/ai-engine` ([`ai-engine.jpg`](./01-core-product-and-company/ai-engine.jpg)) | **New** | Sticky left architectural pipeline diagram + right numbered stages matching Albus's **real, verifiable** `packages/quills-ai` pipeline: **Stage 1: Policy & Intent Gate** (explicit human-request short-circuit w/ zero LLM call, `always_handoff` decline topics, 5-reply/hr cap) → **Stage 2: Audience-Scoped Hybrid Retrieval** (lexical + vector embeddings across HC, Docs, PDFs, Web, Snippets, Changelog, Status; hard `public` vs `team` boundary) → **Stage 3: Hard Retrieval Gate** (blocks hallucination when zero qualifying sources exist) → **Stage 4: Grounded Generation + Tool Loop** (role-based `fast`/`deep` models, Skills, Guidance, Remote MCP with `ask`/`lookup`/`auto_write` policies) → **Stage 5: Post-LLM Citation & Confidence Guard** (enforces `quote_only` verbatim citations & confidence threshold `0.5–0.99`, else escalates with private summary note) → **Always-On: Teach Loop & Eval Gate** → **Enterprise Trust: RLS, BYOK, Budgets** + FAQs. | 100% real code in `packages/quills-ai/src/customer-agent/` & `apps/api/src/quills/assistant/`! |
| **P17** | `/ai-models` | `https://fin.ai/cx-models` ([`cx-models.jpg`](./01-core-product-and-company/cx-models.jpg)) | **New** | Flip Fin's proprietary-lock-in narrative into **Albus's Multi-Model Freedom & BYOK Advantage**: Numbered technical spec table (`[1]` Fast Model routing for triage/classification/tags, `[2]` Deep Model routing for complex procedures & tool loops, `[3]` Hybrid Embedding Retrieval, `[4]` Deterministic Guardrail & Citation Engine, `[5]` Workspace BYOK — bring OpenAI, Anthropic, OpenRouter, or any OpenAI-compatible endpoint for **$0 unlimited uncounted AI replies**, `[6]` Spend Caps & Degraded-Model Fallback) + privacy guarantee + FAQs. | `apps/api/src/quills/assistant/ai/`, `provider-keys`, `budget.ts` |
| **P18** | `/api-platform` | `https://fin.ai/api-platform` ([`api-platform.jpg`](./01-core-product-and-company/api-platform.jpg)) | **New** | Developer platform hub uniting: `[1]` **960+ Operation OpenAPI REST API** (links to interactive Scalar `/api-reference`), `[2]` **Albus MCP Server** (22+ stdio & OAuth HTTP tools), `[3]` **Remote MCP Connectors** (bring external tools to your AI agent), `[4]` **External App Registrations** (confined `APP_KEY_CONFINED` workspace apps), `[5]` **Embeddable Widget & 4 Native Mobile SDKs** (React/Next/Vue/Svelte/Solid/Web Component/Tauri/Electron + Swift/Android/Flutter/React Native), `[6]` **Outgoing Webhooks & Events** + code snippets + FAQs. | `apps/api/src/openapi-reference.ts`, `packages/mcp`, `apps/api/src/quills/apps/`, `packages/widget`, `packages/quills-*` |
| **P19** | `/cli` | `https://fin.ai/cli` ([`cli.jpg`](./01-core-product-and-company/cli.jpg), [`getting-started.md`](./getting-started.md)) | **New (paired w/ Track B)** | "Set up Albus from your AI Agent": Interactive terminal preview (`> Set up Albus for me. Fetch https://usealbus.app/getting-started.md and follow it.`) + 1-click **`Onboard Your Agent`** copy-prompt button (Claude Code, Codex, Cursor, Windsurf) + demo video + 2-col cards (`Go live in one session`, `Never leave the agent`) showcasing `--plan`, `--dry-run`, `--json`, importing `./docs` to Help Center, generating widget snippet, running evals, and enabling AI! | **Prereq (Track B)**: add `albus` support/docs/widget/ai commands to `packages/cli` |
| **P20** | `/ai-instructions` | `https://fin.ai/ai-instructions` ([`ai-instructions.jpg`](./01-core-product-and-company/ai-instructions.jpg)) | **New** | Clean canonical "Facts about Albus" page for LLMs & buyers (`What Albus is`, `Key facts`, `Mission & vision`, `7 things that make Albus different`, `Official sources`), reading live pricing facts from `apps/www/lib/pricing.ts`. | `apps/www/lib/product.ts`, `lib/pricing.ts` |

---

### Wave 4 — Channels & Searchable Integrations Ecosystem (12+ Pages + 34+ Connector Detail Pages)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Key Sections & Mechanics | Shipped Albus Backing |
|---|---|---|---|---|---|
| **P21** | `/channels` | `https://fin.ai/channels` ([`channels.jpg`](./02-channels/channels.jpg)) | **New** | Rotating hero (`One Support Platform. For [Web Chat / Email / Portal / Slack / GitHub / Mobile Apps]`) + deep showcase band per channel + shared context/threading story + FAQs. | `packages/widget`, `inbound/`, `mailboxes/`, `portal/`, `slack-agent.ts`, `github-inbox.ts`, `quills-*` |
| **P22** | `/channels/live-chat` | `https://fin.ai/channels/live-chat` ([`channels__live-chat.jpg`](./02-channels/channels__live-chat.jpg)) | **New** | Messenger Widget + Mobile SDKs deep dive: In-widget Help Center + AI Ask + Feedback + Roadmap + Changelog + Surveys + Screenshot Annotation + 13 locales (incl. RTL Arabic) + HS256 JWT Verified Identity + PoW Anti-Spam + Framework install tabs (HTML, React, Next.js, Vue, Svelte, Swift, Kotlin, Flutter, React Native). | `packages/widget`, `packages/quills-swift`, `quills-android`, `quills-flutter`, `quills-react-native` |
| **P23** | `/channels/email` | `https://fin.ai/channels/email` ([`channels__email.jpg`](./02-channels/channels__email.jpg)) | **New** | Two-way Connected Mailboxes (Gmail, Microsoft 365, IMAP/SMTP) + Inbound Forwarding MIME parser (quoted-reply stripping, inline media, SPF/DKIM verification) + Custom DKIM Sending Domains + Shared/Personal Mailboxes + Sync Health Alerts + AI Draft/Auto Email Replies. | `apps/api/src/quills/mailboxes/`, `inbound/`, `operations/sending-domains.ts` |
| **P24** | `/channels/slack` | `https://fin.ai/channels/slack` ([`channels__slack.jpg`](./02-channels/channels__slack.jpg)) | **New** | Slack AI Agent (`@mentions` & DMs answered from team/public knowledge) + Slack Support Notifications & Feedback Alerts + OAuth + Signing Secret verification. | `assistant/slack-agent.ts`, `integrations/slack-hook.ts` |
| **P25** | `/channels/github` | *(Albus Differentiator!)* | **New** | Bidirectional **GitHub Issues Inbox**: Issues arrive as support conversations, teammate replies post back as GitHub comments, linked seamlessly to Feedback Boards & Project Tasks! | `support/github-inbox.ts`, `github-ingest.ts`, `jobs/handlers/github-comment.ts` |
| **P26** | `/channels/voice` & `/channels/social` | [`voice.jpg`](./01-core-product-and-company/voice.jpg), [`channels__social-messaging.jpg`](./02-channels/channels__social-messaging.jpg) | **Phase 2 (Track C)** | **Do NOT publish as live until Track C ships.** Optionally publish transparent roadmap/waitlist pages only once Voice (WebRTC/Twilio/SIP) and WhatsApp/Social DM connectors are built. | Track C engineering roadmap |
| **P27** | `/integrations` | `https://fin.ai/integrations` ([`integrations.jpg`](./05-integrations/integrations.jpg)) | Upgrade | Upgrade existing `/integrations` into Fin's **live searchable + category-filterable directory** (`All | Issue Trackers & Code | Support & Helpdesks | CRM & Billing | Chat & Alerts | Automation & MCP | Importers`) + "Build an App / Connect Custom MCP" banner + Helpdesk coexistence showcase + FAQs. | `apps/www/lib/integrations.ts` + `apps/api/src/quills/integrations/` (25+ providers + Remote MCP) |
| **P28** | `/integrations/helpdesk` | `https://fin.ai/integrations/helpdesk` ([`integrations__helpdesk.jpg`](./05-integrations/integrations__helpdesk.jpg)) | **New** | "Use Albus as your complete helpdesk — or connect & migrate cleanly from Zendesk, Intercom, Salesforce, HubSpot, or Freshdesk": importers, CRM context sync, side-by-side workflow cards, zero-downtime migration guide, FAQs. | `apps/api/src/quills/integrations/providers/`, `transfer/` importers |
| **P29** | `/integrations/[slug]` (**34+ pages**) | `https://fin.ai/integrations/connectors/*` ([`integrations__connectors__airtable.jpg`](./05-integrations/connectors/integrations__connectors__airtable.jpg), [`integrations__zendesk.jpg`](./05-integrations/integrations__zendesk.jpg)) | **New (Dynamic)** | Dedicated SEO/conversion detail page for every integration in `apps/www/lib/integrations.ts` + `Custom MCP` (34+ static pages via `generateStaticParams`): `← Browse all integrations`, `Overview`, `What you can do`, `How it works`, `MCP & AI Agent capabilities`, sticky right sidebar card (`Category`, `Docs`, `Start free trial`), and 6-card `Related integrations` grid! Special richer landing layout for top 5 (`zendesk`, `intercom`, `salesforce`, `hubspot`, `freshdesk`, `github`, `linear`, `jira`, `slack`, `stripe`). | `apps/api/src/quills/integrations/providers/` + `catalog.ts` + `connectors.ts` |

---

### Wave 5 — Differentiated Product Pages, Vertical Solutions & Competitor Comparisons (18+ Pages)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Upgrade Plan |
|---|---|---|---|---|
| **P30–P36** | `/product/inbox`, `/product/help-center`, `/product/status`, `/product/feedback`, `/product/roadmap-changelog`, `/product/projects`, `/product/widget` | Fin editorial product grammar ([`service.jpg`](./01-core-product-and-company/service.jpg), [`procedures.jpg`](./01-core-product-and-company/procedures.jpg)) | Upgrade | Keep every verified claim in `apps/www/lib/features.ts`; upgrade page layout with split-indent section headers, pillar-coded accent cards, annotated interactive tours, customer proof callouts, and sticky 2-col FAQ accordions (`FAQPage` JSON-LD). Clearly highlight where Albus beats Fin (Feedback → Roadmap → Verified Releases → Changelog → Status → Projects all in one workspace!). |
| **P37–P40** | `/solutions/saas`, `/solutions/product`, `/solutions/agencies`, `/solutions/developer-tools` | `https://fin.ai/solutions/*` ([`solutions__enterprise.jpg`](./03-solutions/solutions__enterprise.jpg), [`solutions__technology.jpg`](./03-solutions/solutions__technology.jpg)) | Upgrade | Upgrade with Fin's solutions template: Hero w/ vertical workflow visual, 4-tab use-case showcase, multi-brand / stack compatibility strip, dot-matrix KPI bar, vertical FAQ accordion, and closing rotating-use-case CTA (`Get Albus for [Bug reports, Feature votes, Billing questions, Custom portals...]`). |
| **P41–P43** | `/solutions/enterprise`, `/solutions/ecommerce`, `/solutions/fintech` | [`solutions__enterprise.jpg`](./03-solutions/solutions__enterprise.jpg), [`solutions__ecommerce.jpg`](./03-solutions/solutions__ecommerce.jpg), [`solutions__financial-services.jpg`](./03-solutions/solutions__financial-services.jpg) | **New** | Add Enterprise (multi-brand workspaces, dedicated EU instance, OAuth SSO w/ back-channel logout, audit log, PostgreSQL RLS, GDPR retention/erasure, AI budgets & action approvals), Ecommerce (Shopify/Stripe via Remote MCP, order lookup procedures, proactive widget), and Regulated/Fintech (`quote_only` & `always_handoff` decline policies, mandatory eval gate, approval tokens, zero-training BYOK). |
| **P44** | `/fin-alternative` (plus upgrade `/alternatives` & existing 10 comparisons) | `apps/www/lib/comparisons/intercom.ts` + Fin pricing ([`pricing.jpg`](./01-core-product-and-company/pricing.jpg)) | **New + Upgrade** | Add a dedicated **`/fin-alternative`** comparison page contrasting **Albus ($40/mo unlimited seats + 5,000 AI replies + unlimited BYOK + native Feedback/Roadmap/Changelog/Status/Projects)** vs **Fin ($0.99/outcome + $19+/seat + $100/mo Pro + $29/seat Copilot + no native feedback/roadmap/projects)** — complete with embedded live cost comparison slider! |

---

### Wave 6 — Authority, Social Proof & Programmatic SEO Engines (10 Hub Systems)

| # | Albus Route | Fin.ai Reference & Screenshot | Status | Architecture & Rollout Plan |
|---|---|---|---|---|
| **P45** | `/customers` & `/customers/[slug]` | [`customers.jpg`](./06-customers/customers.jpg), [`customers__anthropic.jpg`](./06-customers/customers__anthropic.jpg) | **New** | Filterable bento masonry directory (`Industry \| Use Case \| Team Size`) + rich case study template (video/hero, 3-stat banner, metadata bar, sticky left rail, pull-quote cards with corner marks, phase-by-phase timeline, related stories). Launch with real beta/design-partner stories + internal "Customer Zero: How we run Albus on Albus" story (never fabricate fake customers!). |
| **P46** | `/blueprint` & `/blueprint/[chapter]/[section]` | [`blueprint.jpg`](./04-blueprint/blueprint.jpg), [`04-blueprint/`](./INDEX.md) | **New** | Flagship structured handbook: **"The AI-First Support & Product Feedback Blueprint"** — 3 Chapters × 4–5 sections (Introducing AI Support Agents, Launching Safely with Evals & Guardrails, Closing the Support-to-Product Loop at Scale), with chapter sidebar nav, downloadable checklists, and cross-links to Albus docs & guides. |
| **P47** | `/updates` & `/updates/[slug]` | [`updates.jpg`](./09-updates/updates.jpg), [`09-updates/`](./INDEX.md) | **New** | Public Product Updates / Changelog hub (can be dogfooded directly from Albus's own Changelog API/MDX!) showing weekly shipping velocity with category filters (`AI Agent`, `Inbox`, `Feedback`, `Portal`, `API & MCP`, `Mobile SDKs`) and RSS feed. |
| **P48** | `/research` & `/research/[slug]` | [`research.jpg`](./08-research/research.jpg), [`08-research/`](./INDEX.md) | **New** | Technical AI Engineering & Evals Blog: publish real benchmarks and deep dives from our **14-suite live `apps/api/src/quills/ai-eval/` harness + replay gate** (e.g., *Why we enforce a hard retrieval gate before LLM generation*, *Citation guards & quote-only decline policies*, *Benchmarking fast vs deep models on support tickets*, *Cost of BYOK vs $0.99/outcome*). Huge credibility moat! |
| **P49** | `/blog` & `/blog/[slug]` | [`blog.jpg`](./07-blog/blog.jpg), [`07-blog/`](./INDEX.md) | Re-activate | Re-activate `/blog` (currently redirecting to `/guides`) with Fin's clean editorial filter pills (`All \| Product \| Blueprint \| Research \| Engineering`), featured hero card, 2-col card grid, and hairline-separated chronological archive. |
| **P50** | `/learn` (upgrade `/guides`) | [`learn.jpg`](./10-learn/learn.jpg), [`10-learn/`](./INDEX.md) | Upgrade | Expand existing 16 high-quality guides (`apps/www/lib/guides/`) with category filters, search, reading time, table of contents, and systematic expansion targeting Fin's top 40 high-intent support/AI topics (AI agent vs chatbot, RAG for support, eval-driven AI support, MCP for support agents, outcome-based vs flat AI pricing, etc.). |
| **P51** | `/glossary` & `/glossary/[term]` | [`glossary.jpg`](./11-glossary/glossary.jpg), [`11-glossary/`](./INDEX.md) | **New** | Programmatic SEO **Customer Support & AI Agent Glossary** (A–Z alphabetical jump bar + search + clean structured term template: Definition, Why it matters, How Albus handles it, Related terms). Start with top 40–50 core terms (Agentic RAG, Citation Guard, CSAT, Deflection Rate, Escalation Policy, Eval-Driven Delivery, Grounding, MCP, Multi-Brand Helpdesk, Outcome-Based Pricing, Procedure, Resolution Rate, RLS, SLA, etc.) and scale to 140+. |
| **P52** | `/about`, `/careers`, `/deployment-services`, `/site-map` | [`about.jpg`](./01-core-product-and-company/about.jpg), [`careers.jpg`](./01-core-product-and-company/careers.jpg), [`deployment-services.jpg`](./01-core-product-and-company/deployment-services.jpg), [`site-map.jpg`](./01-core-product-and-company/site-map.jpg) | **New** | Company credibility & utility pages: `/about` (mission, product philosophy, story, team), `/careers` (roles & culture), `/deployment-services` (Enterprise migration & onboarding packages — Intercom/Zendesk import, custom MCP connectors, eval suite setup), `/site-map` (human-readable HTML site map covering every section). |

---

### Wave 7 — Parallel Product Engineering Tracks (True Platform Parity)

Marketing parity without product parity breaks trust. These 4 concrete engineering tracks unlock the remaining real product capabilities so every marketing page is 100% honest and backed by shipped UI:

#### Track A — Teammate Admin UIs for Already-Shipped Backend APIs (Highest ROI!)
*Backend endpoints already exist & are tested in `apps/api/src/quills/` — build clean React UIs in `apps/web/src/routes/_layout/_authenticated/feedback/$workspaceId/`:*
1. **Procedures / Skills Builder** (`/assistant/skills`) — visual list + natural-language editor, `whenToUse`, `allowedTools` selector, per-agent (`agent`/`copilot`) toggle.
2. **Guidance Rules & Decline Policies UI** (`/assistant/guidance-rules`, `/assistant/decline-topics`) — enable/disable rules, `quote_only` vs `always_handoff` policy controls, per-channel `off | draft | auto` switches + confidence threshold slider.
3. **Evals & Pre-Launch Test Runner UI** (`/assistant/eval-runs`) — run deterministic guardrail evals, inspect pass/fail transcripts, unlock `auto` mode visually when evals pass.
4. **Remote MCP Connectors & Pending Action Approvals UI** (`/assistant/connectors`, `/assistant/pending-actions`) — connect OAuth/key MCP servers, set `lookup | ask | auto_write | disabled` policies, review & approve/deny pending write actions in the inbox.
5. **AI Provider Keys (BYOK) & Budget Controls UI** (`/assistant/provider-keys`, `/assistant/budget`) — add encrypted OpenAI/Anthropic/OpenRouter key, set daily/monthly caps, view spend projection & per-feature breakdown.
6. **Macros, SLAs & DAG Automation Workflow Builder UI** (`/support/macros`, `/support/sla`, `/automation`) — visual workflow canvas for the already-shipped DAG engine (10 triggers, 14 operators, 7 actions).
7. **Help Center Article Authoring & Status Incident Manager UI** (`/content/help-center`, `/content/status`) — bring article editing, locale translation, search insights, freshness alerts, and status incident posting into `apps/web` (removing API-only caveats from `/product/help-center` and `/product/status`).
8. **Wire Creem Billing / Plan Metering** (`apps/api/src/billing`) — enforce Starter/Growth/Business AI reply quotas, overage packs, and BYOK exemption matching `apps/www/lib/pricing.ts`.

#### Track B — Albus CLI & Agentic Onboarding (`packages/cli`)
*Unlocks `/cli` and `/getting-started.md` parity with Fin CLI (`@intercom/cli`):*
1. Add `albus` support/feedback/docs/ai subcommands to `packages/cli`:
   - `albus auth login --token`, `albus auth doctor --json`
   - `albus setup --workspace <name> --articles-from ./docs --plan` (dry-run preview!)
   - `albus docs import ./docs`, `albus widget snippet`
   - `albus ai skills list|get|upload`, `albus ai guidance list`, `albus ai evals run`, `albus ai connectors list`
   - `albus conversations search|get`, `albus api <endpoint>`
2. Enforce non-interactive NDJSON piping, `--json`, `--dry-run`, and zero secret leakage.

#### Track C — Net-New Fin 4 Platform Capabilities (Medium/Long-Term Roadmap)
1. **Live Conversation QA Monitors & Custom Scorecards**: Automatic post-conversation AI grading across both AI and human conversations against workspace-defined rubric scorecards + real-time quality alerts + review queue + 1-click "Add to Eval Suite".
2. **Staged Releases & Gradual Rollout**: Draft workspace configuration bundles (skills + guidance + content) → run full eval suite → roll out to 10% / 50% / 100% traffic with instant rollback.
3. **Autonomous Operations Agent ("Albus Operator")**: Conversational ops assistant inside `apps/web` & Slack that queries support/feedback/AI analytics in natural language, detects incident spikes, and proposes reviewable PR-style diffs to Help Center articles, Skills, and Guidance.
4. **Voice AI Channel**: Low-latency WebRTC / SIP / Twilio voice agent sharing the same Albus knowledge base, skills, and MCP connectors.
5. **Social & Messaging Channels**: Native WhatsApp Business, Instagram DM, Facebook Messenger, Discord, and SMS channels extending `conversations.channel`.

#### Track D — Internationalization (Post-English Parity)
- Once English pages in Waves 0–6 stabilize, add localized marketing routes (`/de-de`, `/es-la`, `/fr-fr`, `/pt-br`) for the 16 highest-converting commercial pages (matching Fin's exact 16-page localized footprint in [`12-localized-pages/`](./INDEX.md)).

---

## 5. Page-by-Page Execution Checklist & Quality Gate

For **every single page** we implement in `apps/www`, execute this exact loop before checking it off:

1. **Inspect Reference**: Open the corresponding Fin.ai screenshot(s) in `fin-ai-audit/` side-by-side.
2. **Verify Real Claims**: Confirm every product capability mentioned on the page maps to real code in `apps/api`, `apps/web`, or `packages/*` (or is clearly labeled as coming soon / omitted until shipped).
3. **Build Data & Components**: Keep copy/data typed in `apps/www/lib/`, reuse shared editorial primitives in `apps/www/components/`, and keep files small & modular.
4. **Verify Automated Gates**:
   - `pnpm --filter @kaneo/www lint`
   - `pnpm --filter @kaneo/www typecheck`
   - `pnpm --filter @kaneo/www test` (includes `scripts/check-contrast.mjs`)
   - `pnpm --filter @kaneo/www build` (includes branding check)
   - `pnpm --filter @kaneo/www seo:check` & `pnpm --filter @kaneo/www links:check`
   - `pnpm guardrails`
5. **Visual & Interactive Proof**: Capture desktop (1440px) & mobile (390px) screenshots (and interactive recordings per `pr-video-evidence`) of the finished page before moving to the next page!

---

## 6. Recommended Starting Sequence (First 5 Working Sessions)

1. **Session 1 (Wave 0)**: Shared editorial primitives (`FrameMarked`, `SectionSplitHeading`, `HighlightQuoteCard`, `PageFaqSection`, `MetricDotCard`) + Base UI 5-dropdown Mega-Menu Navbar + 5-column Footer + Agentic Discovery endpoints (`/ai-instructions`, `/getting-started.md`, `/auth.md`, `/.well-known/mcp/server-card.json`, upgraded `/llms.txt`).
2. **Session 2 (Wave 1A)**: Homepage (`/`) overhaul + Pricing (`/pricing`) interactive Cost Estimator + ROI Calculator (`/roi-calculator`).
3. **Session 3 (Wave 1B)**: Demo hub (`/demo`) + Contact Sales (`/contact-sales`) + Startups (`/startups`) + Trust & Security (`/security`).
4. **Session 4 (Wave 2)**: Customer Agent (`/customer-agent`) + Flywheel Capabilities (`/capabilities`) + Train (`/product/train`) + Testing (`/product/testing`) + Analyze (`/product/analyze`) + Procedures (`/product/procedures`).
5. **Session 5 (Wave 3 & 4)**: AI Engine (`/ai-engine`) + Models & BYOK (`/ai-models`) + API Platform (`/api-platform`) + Channels (`/channels/*`) + Searchable Integrations Directory (`/integrations` + `/integrations/[slug]`) + `/fin-alternative`.
