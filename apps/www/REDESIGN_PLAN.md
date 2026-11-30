# `apps/www` redesign plan: Chatwoot-grade marketing site, sleeker

Status: P1–P8 implemented on 2026-11-30. Remaining items are listed under Progress. Branch `feat/www`.

## Progress

| Phase | State | Notes |
|---|---|---|
| P1 Foundation | Done | Package `@kaneo/www` on port 3002; palette in `app/globals.css`; `pnpm contrast:check`; calmer `fade-in` that respects reduced motion; `scripts/branding/check.mjs` treats `apps/www` like `apps/site`. |
| P2 Shell | Done | Navbar Product / Solutions / Resources / Pricing linking to the product and solution pages; footer with Product, Solutions, Company, Resources and Legal groups and a theme toggle. |
| P3 Homepage | Done | Announcement bar (newest release from `CHANGELOG.md` at build time, tested in `lib/announcement.test.ts`), hero with 5 product tabs, integrations strip, 7 numbered sections, founder statement, sponsors, testimonial slot (renders nothing until `lib/testimonials.ts` has real, permitted quotes), closing CTA. |
| P4 Feature pages | Done | `/product/[slug]` for inbox, ai, help-center, status, feedback, roadmap-changelog, projects, widget (data in `lib/features.ts`, template `components/landing/feature-page.tsx`, FAQ and breadcrumb JSON-LD); `/features` with anchor nav; `/integrations` from `lib/integrations.ts`. |
| P5 Solutions, security, mobile, demo | Done | `/solutions/[slug]` (saas, product, agencies, oss), `/security`, `/mobile` (facts from the mobile-app doc; the App Store button appears only when `brand.appStoreUrl` is set) and `/demo` (native mailto form, no backend), linked as "Talk to us" in the navbar, footer and closing CTA, like Chatwoot's "Request a demo". |
| P6 Pricing | Done | Free self-hosted column next to the existing plans, plus a "Compare how it's run" table. Every plan has every feature, so the table compares hosting, backups, upgrades and support. |
| P7 Long-tail restyle | Done through tokens, visually checked | Blog, guides, comparisons, docs shell, plugins, community and press take the palette from the shared theme variables. Screenshots of each show consistent type, colour and spacing, so no per-page rewrite was needed. |
| P8 SEO and assets | Done, except custom OG images | New routes are in `sitemap-pages.xml`; `seo:check` passes for 167 pages. Per-page OG PNGs are blocked on human approval: every new public image needs an approved entry in `branding/asset-review.json`, so they use the shared social image until someone reviews generated ones. `scripts/branding` checks `apps/www` sources, assets and build output against the reviewed `apps/site` twins. |

Deviation from §0: homepage copy lives in `lib/home.ts`, following `lib/comparisons` and `lib/guides`, not in `i18n/en-US.json`. The `landing` keys there are shared with `apps/site` and synced across 20 locales, and the marketing site serves English only.

Palette finding: the source's slate-600 measures 4.47:1 on paper-50, under AA. Muted text uses slate-700 (6.7:1); slate-600 is kept for icons and non-text marks.

Goal: rebuild `apps/www` so it follows the structure and story rhythm of
chatwoot.com, section for section, while looking calmer and more polished.
Every claim maps to a feature that ships in this repository today. Where
Chatwoot sells something we do not have, the slot is filled with something
we have and they don't. It is never faked.

---

## 0. Starting point and hard constraints

| Fact | Consequence |
|---|---|
| `apps/www` is an untracked byte-for-byte copy of `apps/site` (Next 16, Tailwind 4, Base UI, fumadocs). Package name is still `@kaneo/site`. | Rename the package to `@kaneo/www`, change the dev port to 3002, and add it to the workspace scripts. Decide whether `www` replaces `site` (§10, Q1). Until then, docs, blog, guides and alternatives stay as they are; only marketing surfaces change. |
| Public product name is **quills** (`branding/config.json`). Marketing URL is `quills-site.playbookmedia.io`. Copy passes through `@kaneo/branding`. | All copy uses `brand.name` or adapted i18n values. `pnpm branding:check` must pass on `apps/www`. Every new image or logo needs an entry in `branding/asset-review.json` and human approval. |
| Marketing copy is read from `i18n/en-US.json → landing.*` (`lib/landing.ts`). | New sections get keys under `landing.*`. No hard-coded strings in components, matching the AGENTS.md UI rule. |
| No customer logos, testimonials, compliance certificates or star counts exist that we may truthfully show. | Chatwoot's social-proof slots are replaced with verifiable proof (§3, rows H2, H9 and H10). Nothing is invented. |
| `scripts/check-seo.mjs`, `generate-og.mjs`, sitemap and `llms.txt` routes exist. | New routes must register in the sitemap, pass `seo:check`, and get OG images. |

---

## 1. Design system: the palette from the reference image

Five families, one role each. Nothing outside them except semantic status
colours (success, warning, destructive), which are tinted to match.

| Family | Role | Anchor token | HEX | OKLCH (from source) |
|---|---|---|---|---|
| **Paper** | Canvas (page background, light) | `paper-50` | `#F3F1EC` | 95.8% 0.007 89 |
| **Stone** | Surface (cards, panels, inputs, hairlines) | `stone-200` | `#DAD6CD` | 87.7% 0.013 87 |
| **Slate** | Muted (secondary text, icons, captions) | `slate-600` | `#6B6F76` | 54.1% 0.012 262 |
| **Graphite** | Ink (body text; dark-mode canvas) | `graphite-900` | `#1F1E1C` | 23.5% 0.004 85 |
| **Indigo** | Primary (CTAs, links, focus, highlights) | `indigo-600` | `#3A4FD1` | 49.5% 0.200 270 |

Each family has a 50–900 ramp in the source. Only the anchor values above are
clearly legible in the screenshot. **Build the full ramps in OKLCH** from each
anchor: keep the hue, scale chroma with lightness, and use lightness stops
97/93/87/78/68/58/48/38/28/20. Then compare against the source image before
merging. Do not hand-copy blurry hex values.

### Semantic mapping (`app/globals.css`, one file)

Keep the existing shadcn semantic variable names so every `components/ui/*`
primitive re-themes for free. Change only their values.

| Semantic var | Light | Dark |
|---|---|---|
| `--background` | paper-50 | graphite-900 |
| `--card`, `--popover` | white → stone-50 | graphite-800 |
| `--muted` (fills) | stone-100 | graphite-800 |
| `--border`, `--input` | stone-200 | graphite-700 |
| `--foreground`, `--card-foreground` | graphite-900 | paper-50 |
| `--muted-foreground` | slate-600 | slate-400 |
| `--primary` | indigo-600 | indigo-400 |
| `--primary-foreground` | paper-50 | graphite-900 |
| `--ring` | indigo-500 | indigo-400 |
| `--accent` (hover fills) | stone-100 | graphite-800 |
| `--code` | stone-100 | graphite-800 |

Contrast targets, checked by script (§9):
- Graphite-900 on paper-50 ≈ 16.7:1 (AAA). Slate-600 on paper-50 ≈ 5:1, so it is AA for body text. Never use slate-500 or lighter for text.
- Paper on indigo-600 ≈ 6.5:1 (AA). **Indigo-600 on graphite fails (≈2.8:1)**, so dark mode must use indigo-400 or lighter. Verify ≥4.5:1.

### Polish rules: what makes it sleeker than Chatwoot

1. **Warm neutrals, one accent.** Paper, stone and graphite are warm. Indigo is the only saturated colour on the page, used for at most one primary CTA per viewport, links, and active states.
2. **Hairlines over shadows.** Use 1px stone-200 borders. Shadows only on floating UI (menus, the hero frame), and only one soft layer.
3. **Type:** Geist Variable (already installed). Display sizes 56/44/32 at −0.02em, weight 500. Body 16/26. Mono Geist Mono for eyebrows, labels and numbers, echoing the reference card (`01/10`, `--paper-50`).
4. **Numbered eyebrows** in the reference style, e.g. `02 / 09 · INBOX`, in mono uppercase slate-600 with a stone-200 pill. This replaces Chatwoot's eyebrow links and gives the page a visible spine.
5. **Real product, not illustrations.** Every visual is a live React mock built from the app's own components and seeded data, extending the existing `components/landing/app-preview`, `product-showcase` and `task-feature-preview`. Screenshots only where a live mock is too heavy. All mocks are themed with the palette.
6. **Motion:** fade/translate 8px, 240ms, `ease-out`, triggered once on enter (reuse `fade-in.tsx`). Tab switches cross-fade at 180ms. Everything respects `prefers-reduced-motion`. No parallax and no auto-playing carousels.
7. **Rhythm:** container 1152px (`max-w-6xl`, unchanged). Sections are 128px apart on desktop and 80px on mobile, separated by full-bleed stone-200 hairlines (reuse `section-separator.tsx`).
8. **Density cap:** each section gets one H2, at most one sub line, at most four points, and one visual. Chatwoot packs more cards per section; we cut the cards and enlarge the visual.

---

## 2. Feature inventory: what we can claim, with proof paths

Source of truth is the code. API module paths are under `apps/api/src/`.

| Area | Shipped capability | Code |
|---|---|---|
| Inbox | Shared conversations: mine / unassigned / open / queue / all views; assignment, teams, tags, participants, custom attributes, bulk actions, merge, handoff, scheduled send, away replies, office hours, wait estimates, presence/collision detection, spam and IP blocks | `quills/support/*`, web `feedback/$ws/conversations/*` |
| Tickets | Ticket types, statuses, fields, watchers, lifecycle, external links, read state, "my tickets", triage | `quills/support/ticket-*`, web `tickets`, `my-tickets`, `triage` |
| SLA | SLA policies and office-hours calculation | `support/sla.ts`, `office-hours-calc.ts` |
| Macros | Canned replies and macros | `support/macros.ts`, schema `macros.ts` |
| Channels | Website messenger widget (JS + React SDK `@quills/widget`), email in/out (forward parsing, DKIM, sending domains), customer portal (sign-in, conversations, tickets, magic links), Slack agent, GitHub inbox, REST API + webhooks + MCP | `packages/widget`, `quills/inbound`, `operations/sending-domains.ts`, `support/customer`, `assistant/slack-agent.ts`, `support/github-inbox.ts`, `delivery/webhooks.ts`, `packages/mcp` |
| AI assistant | Copilot drafts, reply suggestions, summaries (conversation and ticket), sentiment, knowledge from documents/PDFs/web sources, guidance, guardrails, protected terms, skills, connectors, actions that wait for human approval, AI budgets, analytics, help-center AI answers, content-gap suggestions, an eval suite | `quills/assistant/*`, `ai-eval/*`, web `autopilot`, `knowledge` |
| Automation | Workflow engine with a graph model, runs history, settings; Kaneo workflow rules | `quills/automation/*`, `workflow-rule/` |
| Help center | Articles, collections/categories, translations per locale, article feedback, freshness tracking, search insights, redirect rules, custom domain, widget "ask the KB" | `quills/content/help-center/*`, `widget/kb-ask.ts`, `operations/domains.ts`, portal `hc/$locale` |
| Status page | Components, groups, incidents, maintenance, templates, subscribers | `quills/content/status/*`, portal `status` |
| Feedback | Boards, posts, voting, comments, statuses, tags, custom fields, merge and duplicate detection, moderation, demand scoring, insights, signals, surveys (incl. CSAT email) | `quills/feedback/*`, `support/customer/csat-email.ts` |
| Roadmap and changelog | Roadmaps with columns/buckets, changelog with categories, translations, subscribers, engagement, AI drafting, release "draft and ship" | `feedback/roadmap*`, `feedback/changelog*`, `quills/releases` |
| Contacts / CRM | People, companies, company import, attributes, segments and segment rules, timeline, identities, lead merge, user tags, blocking, audit log | `quills/directory/*` |
| Reporting | Support reporting, analytics, reopens, team counts, visitor analytics, admin overview, AI analytics | `quills/reporting/*`, `support/support-reporting.ts` |
| Projects (Kaneo) | Boards, list, Gantt, task relations, custom fields, labels, time entries, calendar feed, search, activity, realtime | `task`, `task-relation`, `time-entry`, `calendar-feed`, `ws` |
| Integrations | Slack, Discord, Teams, Mattermost, Telegram (notifications); GitHub, GitLab, Gitea, Tangled; Jira, Linear, Asana, ClickUp, Monday, Notion, Trello, Azure DevOps, Shortcut; Zendesk, Intercom, Freshdesk, HubSpot, Salesforce; Stripe, Segment; Zapier, Make, n8n, ntfy; generic webhooks | `quills/integrations/providers/*`, `*-integration/` |
| Import | Jira, Linear, Trello, Plane, Planka; Quills archive transfer | `packages/importers`, `quills/transfer` |
| Platform | Self-host (Docker compose, Helm, Coolify, single instance, Redis optional), mobile (Expo iOS/Android), desktop, CLI, plugins + catalog, MCP server, OpenAPI | `compose*.yml`, `charts/kaneo`, `apps/mobile`, `apps/desktop`, `packages/cli`, `catalog/`, `packages/mcp` |
| Trust | RBAC + permission vocabulary, scoped API keys, SSO via custom OAuth and backchannel logout, audit log, GDPR export/erase/retention/redaction, tenant row-level security | `packages/permissions`, `quills/privacy/*`, `backchannel-logout`, `oauth` |
| Customisation | Brands, widget and website branding, languages, custom and sending domains, "powered by" control, branded email | `quills/settings/*`, `operations/powered-by.ts`, `framework/brand-mail.ts` |

**Not shipped, so never claimed:** WhatsApp/Meta, Instagram, Facebook
Messenger, SMS, voice/phone, TikTok, LINE, Telegram *as a conversation
channel* (it exists for notifications only), SOC 2 / Type II, customer
logos, G2 rating.

**Verify before writing copy** (exists in code, depth unknown):
auto-translate of *live conversations*, keyboard shortcuts in the inbox
(a command palette exists in `apps/web/src/components/command-palette`),
and whether brands can run several separate help centers.

---

## 3. Chatwoot → quills, section by section

Homepage, top to bottom. "Match" means same purpose and same position.

| # | Chatwoot section | Ours | Decision |
|---|---|---|---|
| H0 | Announcement bar ("Introducing voice calls") | Bar linking to the newest changelog entry, read from our own changelog | **Match.** One line, dismissible, hidden when there is no entry newer than 30 days |
| H1 | Hero: H1, sub, 2 CTAs, proof row, 4-tab product switcher | H1 + sub + "Start free" / "Book a demo" (or "Self-host"), proof row = open-source licence · self-host in 5 min · iOS/Android. **5 tabs: Inbox · AI assistant · Help center · Feedback & roadmap · Projects** | **Match plus one tab.** The fifth tab is our differentiator |
| H2 | Logo strip "Trusted by 15,000+" | "Connects to the tools you already run": monochrome strip of integration marks (GitHub, Slack, Linear, Jira, Zendesk, Intercom, HubSpot, Stripe, Zapier, n8n…) | **Substitute.** No customer logos exist. Marks need asset review |
| H3 | Captain AI: 4 numbered points + chat mock; then 4 stacked cards (fewer tickets, monitors, copilot drafts, scenarios) | **AI assistant**: learns from your docs, PDFs and websites · answers in the widget and help center · drafts replies for teammates · asks a human before acting (pending actions). Cards: resolved vs handed off (assistant analytics); *What customers keep asking* (feedback insights + content-gap suggestions); copilot draft; guidance + guardrails as the "process it follows". Extra badge: "Evaluated before it ships" (ai-eval) | **Match 1:1** |
| H4 | Omnichannel: icons + inbox mock, 4 points (Meta, email, widget, API) | **One inbox**: website messenger · email threaded like chat · Slack and GitHub where your users already are · open API, webhooks and MCP (code block showing a real endpoint from `apps/docs/openapi.json`) | **Match 3 of 4.** Meta replaced by Slack/GitHub |
| H5 | Voice (new) | **Feedback → roadmap → changelog loop**: a request from a conversation becomes a voted post, then a roadmap card, a linked task, and a changelog entry that notifies the voters | **Substitute.** No voice; this is the feature Chatwoot lacks |
| H6 | 3 cards: macros · automations · auto-translate | Macros · automation workflows · languages (help-center and changelog translations; conversation translation if verified) | **Match** |
| H7 | Help center: 4 points + multi-portal mock | Every collection in every language · your domain · AI answers + search insights + freshness alerts · article feedback. Mock: real portal `hc/$locale` styling | **Match.** "Portal per audience" only if brands are verified |
| H7b | — | **Status page** (components, incidents, maintenance, subscribers) as a compact band next to the help center | **Extra.** Ours only |
| H8 | Industries tabs (e-commerce, local, logistics, fintech) | **Use cases** tabs: SaaS support · product teams · agencies · open-source maintainers. Each tab: 3 bullets + mini mock + link to an existing guide (`lib/guides/*`) | **Match the format.** Segments we can back |
| H9 | Customer stories + case study card | **Built in the open**: founder statement (exists), community projects (`/community`), sponsors (exists), public roadmap link. Testimonial slot is built but hidden until real quotes exist | **Substitute, honestly** |
| H10 | Open source & self-hosting: GitHub/deploy CTAs, stars, contributors, SOC2/GDPR badges, README mock | Same layout: GitHub + deployment guide CTAs; facts = licence, single container, Redis optional, Helm/Coolify; trust chips = RBAC · SSO · audit log · GDPR export & erasure · row-level tenant isolation. Terminal mock with `docker compose up` | **Match.** No SOC2 claim |
| H11 | Footer | §4 | **Match** |
| H12 | (Features page) closing CTA | Closing CTA band on the homepage too: indigo-600 field, one line, two buttons | **Add** |

---

## 4. Information architecture

### Top nav (mirrors Chatwoot: Product ▾ · Solutions ▾ · Resources ▾ · Pricing · Help center | Sign in · Book demo · Sign up)

- **Product ▾** (two-column mega menu with icon, title and one line per item)
  - *Support:* Inbox · AI assistant · Help center · Status page · Messenger widget
  - *Product feedback:* Feedback boards · Roadmap · Changelog · Surveys
  - *Work:* Projects & boards · Integrations · Mobile & desktop · API & MCP
  - Footer row: "All features →" `/features`
- **Solutions ▾**: SaaS support · Product teams · Agencies · Open source · Startups · Compare (`/alternatives`)
- **Resources ▾**: Docs · API reference · Guides · Blog · Plugins · Community · Roadmap · Press
- **Pricing** · **Help center** (`supportUrl`)
- Right: Sign in (ghost) · **Start free** (indigo, the only filled button)
- Mobile: existing `Sheet`, accordion groups, CTA pinned to the bottom

Rebuild on the existing `components/ui/navigation-menu.tsx` with `viewport` on,
so the panel animates width and height. No new dependency.

### New routes (`app/`)

| Route | Template | Chatwoot counterpart |
|---|---|---|
| `/features` | Long page, sticky anchor nav: Channels · Inbox · AI & automation · Customers · Reporting · Productivity · Customisation · Integrations · Security · **Feedback & roadmap** · **Projects** | `/features` |
| `/product/inbox`, `/product/ai`, `/product/help-center`, `/product/status`, `/product/feedback`, `/product/roadmap-changelog`, `/product/projects`, `/product/widget` | Feature page template (§5) | `/captain`, `/features/live-chat`, `/product/help-center` … |
| `/integrations` | Filterable grid built from one typed list in `lib/integrations.ts` | `/features/integrations` |
| `/solutions/[slug]` | Use-case template (hero, 3 problems → features, guide links, CTA) | `/industries/*` |
| `/mobile` | iOS/Android/desktop download page (store links only when `brand.appStoreUrl` is set) | `/mobile-apps` |
| `/security` | Trust page: RBAC, SSO, audit, GDPR tooling, tenant isolation, self-host, disclosure policy (`SECURITY.md`) | `/security` |
| `/demo` | Short form (name, email, team size) to `mailto:` or an existing endpoint; no new backend | `/request-a-demo` |

Keep, restyled: `/pricing`, `/plugins`, `/alternatives` + `[slug]`, `/guides`,
`/blog`, `/docs`, `/api-reference`, `/community`, `/press`, `/privacy`, `/terms`.

### Footer (Chatwoot's groups, our links)

- Brand block: logo, one-line positioning ("Open-source customer support, feedback and projects in one place. A self-hosted alternative to Intercom, Zendesk and Canny."), social icons (GitHub, Discord).
- **Product:** Features · Integrations · Solutions · Mobile & desktop · CLI · MCP · Changelog · Roadmap
- **Company:** Blog · Community · Press · Sponsors · Contact
- **Resources:** Docs · Self-hosting · API reference · Plugins · Contributing · Guides · Compare
- **Legal:** Privacy · Terms · Security · Licence
- Bottom row: language (EN), system status link (our own status page), theme toggle (exists).

---

## 5. Templates

**Feature page** (`components/landing/feature-page.tsx`, data-driven like
`comparison-page.tsx`, with content in `lib/features/<slug>.ts` and copy in i18n):
1. Eyebrow, H1, sub, two CTAs, hero mock
2. 3–4 alternating "capability rows" (copy left, mock right), reusing the `features.module.css` pattern
3. Capability grid of 6–9 small items, icon + title + one line, all from §2
4. "Works with" integration chips filtered to the relevant ones
5. FAQ (accordion, exists) that also emits FAQ JSON-LD (`json-ld.tsx` exists)
6. Closing CTA band

**Use-case page:** hero → three problem/feature pairs → relevant guides → CTA.

**Live mocks:** one folder `components/landing/mocks/`, one component per mock
(inbox, ai-chat, help-center, status, roadmap, changelog, widget, terminal),
seeded from static fixtures in the same folder. These must be pure display
with no fetching. Lazy-load the ones below the fold with `next/dynamic`.

---

## 6. Pricing page

Keep our real plans from `pricing-plans.tsx`: Cloud Personal $4,
Cloud Team $5/user, Managed instance from $299, plus self-hosted free. Adopt
Chatwoot's layout:

1. H1 + sub + monthly/annual toggle (exists)
2. Four columns: **Self-hosted (free)** · Cloud Personal · Cloud Team (*Most popular*, indigo hairline, not a filled card) · Managed instance
3. "Compare all features" table, grouped like `/features`. Pull plan entitlements from `apps/api/src/billing` so the table cannot drift
4. AI section: what the assistant includes and how AI budgets work (`assistant/budget.ts`), stated only as the billing code actually enforces it
5. FAQ: data location, export (`privacy/export-subject`), self-host vs cloud, refunds, open-source/non-profit discount (only if real)
6. Closing CTA

---

## 7. Implementation phases

Each phase is one PR to `staging`. Order matters. Phases 1–2 unblock everything else.

**P1: Foundation** (small)
- Rename the package to `@kaneo/www`, set the port, wire it into the root scripts and CI matrix.
- Add palette ramps and semantic remap in `app/globals.css` (§1); dark mode via the existing `.dark`.
- Add a contrast check (`scripts/check-contrast.mjs`, about 30 lines, OKLCH → sRGB → WCAG ratio) and run it in `lint`.
- Type scale and eyebrow utility in CSS. A `SectionHeader` component (eyebrow, H2, sub).

**P2: Shell**
- Navbar mega menu, mobile sheet, footer (§4). Announcement bar component.
- i18n keys `landing.nav.*`, `landing.footer.*`.

**P3: Homepage** (largest)
- Sections H0–H12 in §3, one component file each under `components/landing/home/`.
- Mocks in `components/landing/mocks/`. Reuse the existing `app-preview` data for the Projects tab.
- Replace `app/page.tsx` composition. Delete components it no longer uses (`product-details`, old `features`) once nothing imports them.

**P4: Feature pages + `/features` + `/integrations`**
- Template, 8 product pages, features index, integrations grid from `lib/integrations.ts`.

**P5: Solutions, mobile, security, demo**

**P6: Pricing restyle + compare table**

**P7: Restyle long-tail pages** (blog, guides, alternatives, docs chrome, plugins, community, press). Mostly token inheritance, plus spot fixes.

**P8: SEO and assets**
- Sitemap entries, OG images for every new route (`og:generate`), `llms.txt` update, JSON-LD.
- Brand asset review for every integration mark and screenshot.

---

## 8. Copy principles

- Lead with the outcome, then the mechanism. Each H2 is at most 8 words. Each sub is one sentence.
- Positioning line: *open-source customer support, feedback and projects in one place, hosted by us or by you.*
- Do not use competitor names on the homepage. Comparison lives in `/alternatives`.
- Write numbers as real numbers from the code (integration count, languages), computed at build time, never typed by hand.
- Every claim traces to §2. A PR reviewer can reject any sentence without a code path.

---

## 9. Verification and acceptance

Per PR:
- `pnpm --filter @kaneo/www typecheck`, `lint`, `test`, `seo:check`, `build`
- `pnpm branding:check` clean (exit 0)
- Contrast script passes in both themes
- Lighthouse on `/`, `/features` and `/pricing` (mobile): Performance ≥ 90, Accessibility 100, CLS < 0.05, LCP < 2.0s
- Keyboard: nav mega menu, tabs, accordions and the mobile sheet are fully operable, with a visible indigo focus ring
- `prefers-reduced-motion`: no transforms
- Visual check at 375 / 768 / 1280 / 1536 in light and dark
- AGENTS.md: independent review plus a narrated `pr-video-evidence` walkthrough of the pages that changed

Definition of done for the whole effort: each §3 row is implemented or
deliberately substituted as listed, each §4 route exists, and no sentence on
the site makes a claim missing from §2.

---

## 10. Decisions taken by default (change if wrong)

1. **`www` vs `site`:** `www` becomes the marketing site and `site` is retired after P7. Until then both build.
2. **Second CTA** is "Self-host it" (deployment guide) instead of "Book a demo", because there is no sales process to back a demo yet. The `/demo` route ships but stays out of the hero.
3. **Hero tabs** order: Inbox, AI assistant, Help center, Feedback & roadmap, Projects.
4. **Integration marks** in monochrome slate, each one gated on asset review.
5. **Testimonial and case-study slots** are built and hidden behind empty data.
