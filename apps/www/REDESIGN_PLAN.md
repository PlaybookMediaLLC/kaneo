# `apps/www` redesign plan: Chatwoot-grade marketing site, sleeker

Status: Round 1 and Round 2 implemented on 2026-11-30; Round 3 (audit and plan) implemented on 2026-12-01 and then superseded in look and positioning by Round 4 (polar.sh-style, hosted only). Round 5 (Chatbase-style pricing) and Round 6 (docs and API reference restyle, detailed API reference, problem-focused guides) implemented on 2026-12-01. Branch `feat/albus-rebrand`.

Brand note: Round 1 below says quills and `quills-site.playbookmedia.io`. The product is now **albus** on `usealbus.app` (commit `ed86c995f`). Copy still goes through `@kaneo/branding`, so read "quills" below as `brand.name`.

---

# Round 8: portions taken from unkey.com (2026-12-02)

The home page and the shared building blocks now follow unkey.com's design language. Round 7's card radii still apply where this round didn't reach (index cards, story cards).

- **Shared parts** (`components/landing/stage.tsx`, `app/site.css`):
  - `PillCta` became `Cta`: a square solid button, or a square outlined one, with no chevron. The navbar's "Start free" matches it.
  - `Eyebrow` is a hairline chip with a lime square and a mono uppercase label. Every home section opens with one.
  - `Highlight` and the `highlight` utility add a signal-lime marker (`--color-signal`). It is used once, on "ships" in the hero.
  - `bg-hatch` draws the diagonal hairlines for bands between blocks.
  - `MediaPanel` is square, and `AppWindow` frames use a 6px radius.
  - `CardTrio` became a row of hairline cells, each opening with a bold lead-in ("Title. Body").
- **Hero** (`home/sections.tsx`, `home/chip-field.tsx`):
  - Behind the headline is a field of chips naming real capabilities, taken from every product page's `capabilities` list. It drifts slowly, holds still for reduced motion, and screen readers skip it.
  - The headline sits at the bottom left, with the two calls to action at the bottom right, then the product screenshot.
  - The four proof facts follow as a row of hairline cells (`home/proof-strip.tsx`).
- **Chapters:** a chip ("01 The feedback loop"), then the headline with a short muted paragraph beside it.
- **The feedback loop** (`home/loop-tabs.tsx`):
  - A row of square tabs (Conversation, Feedback post, Roadmap, Task, Changelog) over one panel, with a hatched band under it.
  - Each panel has the step's words and its real screen: Inbox, Autopilot, Roadmap, Project board, Changelog.
  - All panels stay in the HTML. Phones scroll the tab row.
- **Square hairline cells** replace the rounded cards in the security list, the product bento and the pricing teaser.
- **Closing call to action** (every page): left-aligned over the "folds" light texture, with a gradient that keeps the headline readable.
- **Removed as dead code:** `FeatureTabs` and its autoplay chain (`use-autoplay`, `lib/autoplay` and its test, `autoplay-stop`, `progress-line`, the `progress` keyframes), plus `chat-playback`.

**Checked:**
- Lint, tsc, tests (45) and the contrast check pass.
- The build, the SEO check (86 pages) and the branding check pass.
- No phone overflow on home, a product page, a solution page, pricing and guides.
- The tabs switch, verified in the browser.
- Lighthouse:
  - Home: 92 / 100 / 100 / 100, CLS 0, DOM 1,128.
  - Product page: 93.
  - Pricing: 94.

# Round 7: Apple Newsroom polish across the whole site (2026-12-01)

The same finish on every page, taken from apple.com/newsroom:
- **Section bars:** every section has a sticky, frosted bar under the navbar (`components/landing/section-nav.tsx`, configs in `lib/section-navs.ts`), with the current page marked. The sections are Features and product pages, Solutions, Compare, Pricing (in-page anchors), Integrations (categories), Guides, Trust (security, privacy, terms) and Company (talk to us, press kit).
- **One card language:** 16px-radius cards with a small uppercase label, the title, a muted summary and meta pinned to the bottom. This covers `StoryCard` (picture first, image zooms on hover), `ContentCard` (comparisons) and the product highlights, related products, solution products, security controls and integration tiles. Large surfaces moved from a 6px to a 16px radius.
- **Product pictures:** `AppWindow` lost its title bar and is now a clean rounded frame captioned "<screen> · Sample data".
- **Guides as articles:** label and date, headline, subhead, share row, captioned hero, short-answer call-out, a 680px reading column and "More guides".
- **Consistency:**
  - Every page edge sits on the site column; the stacked `px-6` padding is gone.
  - Headers use one top spacing.
  - Labels that repeated the section bar's title are dropped.
  - Headings use regular or medium weight only.
  - One page-wide anchor offset (136px) replaces the per-section ones; docs keep their own.
- **Copy fixes:**
  - The security page no longer promises running on your own infrastructure.
  - Single sign-on is marked as Enterprise.
  - Only the dev server shows the upstream press-kit logos; the build swaps in the albus files.
- **Measured:** lint, 49 tests, build with the branding check, SEO on 86 pages, and the source branding check pass. Lighthouse on home, pricing, a product page, integrations, security and a comparison page: performance 90–96, accessibility, best practices and SEO 100, CLS 0.

---

# Round 6: docs and API reference in the site's style, a detailed API reference, and problem-focused guides (2026-12-01)

## What shipped
- **Docs and API reference chrome:**
  - `/docs` and `/api-reference` use the marketing navbar and footer, and sit in the site column (`container-site`), so the logo, sidebar and content line up with every other page.
  - Docs headings use the site's regular-weight display type. Sidebar links are muted 14px with a white rule for the current page. Search and actions are pills.
  - Below lg, a slim bar under the navbar opens the docs sections and search.
  - Scalar is themed with the site tokens. Its sidebar sticks under the 72px navbar.
- **API reference content.** The Zod schemas in `apps/api` now carry descriptions and examples. Measured on `apps/docs/openapi.json` against HEAD:

  | | Before | After |
  |---|---|---|
  | Operations described | 79% | 99.3% |
  | Parameters described | 13% | 99.6% |
  | Fields described | 5% | 98.8% |
  | Examples | 22 | 12,947 |

  - A 17-section introduction covers base URL, authentication, IDs, pagination, errors, rate limits, webhooks and versioning (`apps/api/src/openapi-reference.ts`).
  - The single "Albus" tag of 961 operations is split into 62 tags in 10 `x-tagGroups` (`quills/framework/route-tag.ts`).
  - With prose stripped, the spec matches HEAD except for 10 newly documented error responses (401/402/403/404/400) that those routes already return.
- **Guides:**
  - Eight new guides on the problem albus solves: lost requests, turning conversations into feedback, telling customers when a request ships, tool sprawl, AI pricing, prioritizing, connecting support to engineering, and metrics.
  - A new first group, "The problem: support and product apart".
  - The `/guides` intro is now about support and the feedback loop.
- **Branding:**
  - New API descriptions no longer hard-code the product name.
  - Real identifiers are recorded in `branding/technical-references.json`: the `x-kaneo-*` headers, the `kaneo` enum values, `<kaneo-mention>`, `KANEO_*` variables and the export format. Stale entries are removed.
  - The eight guide images are approved in `branding/asset-review.json`.
  - The source branding check reports 0 findings.
- **Verified:**
  - apps/api typecheck, and 335 test files pass (116 need Postgres and were skipped).
  - apps/web typecheck.
  - Site lint, 47 tests, build with the output branding check, and SEO on 86 pages.

## For the owner
- **AI tool schemas:** the ID helpers in `packages/ids` now use `.meta({ description, example })`, which also adds a description and an example ID to the JSON schemas copilot tools send to the model. The MCP bounds test passes. If example IDs ever leak into model calls, drop `example` there.
- **Possible bugs found by the schema pass (not fixed), now described as they behave:**
  - Saved default SLA, routing and AI-classifier settings, OIDC group mappings and backup schedules aren't acted on.
  - The draft check and the conversation merge preview ignore team limits.
  - The search `userEmail` parameter has no effect on authenticated requests.

---

# Round 5: Chatbase-style pricing with detailed tier tables (2026-12-01)

> **Price cut (owner decision, later on 2026-12-01):** all prices dropped by about 60%.
> - Plans: Starter $10, Growth $40 and Business $120 a month, still 20% off yearly ($8 / $32 / $96).
> - Add-ons: extra AI replies $10 per 1,000, extra Starter members $4 and branding removal $20.
> - Unchanged: AI reply allowances (1,000 / 5,000 / 20,000).
> - The figures below are the original ones. `lib/pricing.ts` is the source of truth, and the comparison pages and guides were recomputed against it.

## Owner decisions
- **Tiers and prices:** Starter $29, Growth $99 (recommended), Business $299 a month, 20% off yearly ($23 / $79 / $239). Enterprise is custom and replaces the $299 managed instance. Chatbase charges $40 / $150 / $500 for the same shape.
- **AI usage:** each tier includes AI replies albus pays for: 1,000 / 5,000 / 20,000 a month, custom on Enterprise. Extra replies cost $25 per 1,000. Replies on the customer's own OpenAI or Anthropic key are unlimited and not counted.

## What shipped
- `lib/pricing.ts` is the single source for tiers, the feature-by-tier matrix (10 groups, about 90 rows), add-ons and the FAQ. The pricing page, homepage teaser, `lib/product.ts` (llms.txt answers), the llms.txt key facts and the JSON-LD offers all read from it or match it.
- `/pricing` has:
  - four tier cards with a monthly/yearly switch and a "Everything in X, plus" list for each tier;
  - a "Plans at a glance" table with price, yearly price, AI replies, extra replies, members, support, hosting, trial and who the plan is best for;
  - four add-on cards;
  - a full "Compare every plan" table whose plan header stays in view while you scroll, with a trial button for each plan;
  - an 11-question FAQ.
- On phones, the glance table stacks into one card per tier, and the compare table becomes a plan picker that shows one plan's column at a time. Nothing scrolls sideways.
- Trial buttons go to `…/auth/sign-up?checkout=<tier>-<monthly|annual>`. The app ignores values it doesn't know yet and starts a plain trial.
- Old plan copy is gone sitewide: $4 / $5 / $299 managed instance, "the full suite on every plan" and "the assistant runs on your own key". The 10 comparison pages and the shared-inbox guide were recomputed against the competitor figures already in each file. Freshdesk is cheaper for one agent, so that page says so.
- Measured: build, branding check, lint, 47 tests and the SEO check (78 pages) pass. Lighthouse on `/pricing` scores 99 / 100 / 100 / 100 (LCP 1.8 s, CLS 0). There are 0 clipped boxes at 390 and 1440 px.

## Must land in the product before this pricing goes live
- **Billing:** `apps/api/src/billing/config.ts` only knows `personal` and `team`. It needs `starter`, `growth` and `business`, each with monthly and annual Creem products and env keys. `apps/web/src/lib/checkout-intent.ts` `VALID` needs the same six values, and the onboarding plan step must offer the new tiers.
- **AI reply metering:** count each widget answer, copilot draft and summary against the plan's allowance, skip replies made on the workspace's own key, hand conversations to the team when the allowance runs out, and sell top-ups at $25 per 1,000.
- **Plan gating:** the compare table puts some features on Growth and up, Business and up, or Enterprise only. Those limits aren't enforced in the app yet, and neither are the two-member limit on Starter, the $9 extra member and the $49 branding removal.

---

# Round 4: polar.sh-style redesign, hosted only (2026-12-01)

Owner decisions this round, which supersede anything below that says otherwise:
- **Design:** the marketing site follows polar.sh's visual language (studied from polar.sh and its Apache-2.0 repo; no copy, logos or assets reused).
- **Not open source:** albus is not open source and not MIT licensed. Every such claim is removed.
- **Not self-hostable:** the free self-hosted plan, Docker/Helm copy, the self-hosting docs, plugins (self-host only) and GitHub source links are gone.
- **New sample data:** product screenshots were reseeded with realistic fictional names and photo avatars of people who do not exist, and every capture was redone.

## What shipped
- **Design system:**
  - Dark by default (#090909 stage, #111 cards, #212121 hairlines, #858585 muted, white primary pills).
  - Light display type at weight 400, on polar's scale: 36, 30 and 24px.
  - A 1280px column (`container-site`).
  - Components in `components/landing/stage.tsx`: Headline (two-tone), Chapter (numbered, hairline), MediaPanel (grayscale texture from `public/images/texture/*.webp`, generated with ImageMagick), AppWindow (a real dark screenshot labelled "Sample data"), CardTrio, PillCta, ArrowLink.
- **Homepage** (`components/landing/home/sections.tsx`):
  - Hero ("Meet albus / Support that ships what customers ask for") beside the product list and the tour.
  - "Why albus exists" with the founder quote.
  - Chapters 01 Inbox, 02 AI assistant, 03 Help center, 04 Feedback loop and 05 Security.
  - The numbered capability grid, the pricing teaser and a centered closing.
- **Inner pages:** product pages (with app windows over texture), pricing, features, solutions, comparisons, guides, alternatives, demo, press and the footer all sit on the column. The old rails and halftone are deleted.
- **Copy:**
  - Pricing is Cloud Personal, Cloud Team and Managed instance.
  - "The full support suite on every plan", with SSO through your identity provider on a managed instance only.
  - The admin audit log is no longer claimed: it was self-hosted only.
- **Retired with redirects:** `/plugins`, `/mobile` (no App Store listing), `/community`, `/solutions/oss` (now `/solutions/developer-tools`), and the open-source and self-hosting guides.
- **Docs:** the Self-hosting tab, CLI, plugins, GitHub App setup, the mobile app page and the self-host proxy and deployment pages are left out of the site, and their URLs redirect to /docs (`lib/docs/source.ts`). Self-host passages in visible docs pages were rewritten.
- **Screenshots** (`scripts/ui-review-bot`):
  - Faces in `avatars/`.
  - `THEME=dark` support.
  - A `/api/plugins` fixture.
  - Support screens in light and dark, plus the project board.
- **Assets:** dark share cards, the press kit and the tour were regenerated, and the asset review and the upstream site's replacement card hash were updated.

## How Round 3's Phase D maps onto the Round 4 redesign

| Item | Round 3 intent | Where it landed |
|---|---|---|
| D1 | One signature motif instead of four effects | Halftone, dotted dividers and tinted frames are deleted. The one motif is grayscale texture behind product windows (`MediaPanel`). |
| D2 | One accent, calmer colour, dark mocks | Monochrome: white on #090909, no saturated bands. Product screens have dark variants and load the dark one by default. |
| D3 | Own copy and order, loop first, fewer sections | Copied headlines are gone. The order is hero, why albus, 01 Feedback loop, 02 Inbox, 03 AI assistant, 04 Help center, 05 Security, capability map, pricing, close. |
| D4 | Mocks readable at 12px or more | Screens are cropped to one panel in an app window. No text under 12px outside the screenshots. |
| D5 | Mobile pass | 0 clipped boxes from 375 to 1440px. The pricing table stacks by plan below `md`. The Learn more pill sits under the picture on small screens. |
| D6 | Details | The header stays on the column with a hairline on scroll. Prices share a baseline. Numbering is consistent. The features nav no longer goes stale. The footer has a copyright line. The "1 command" and "Helm" facts are gone. |
| D7 | Inner pages | Each product page has its own crop in an app window. Solution pages play their scripted workflow with the proof row. `/features` lists API-only items once, under "For developers". |

## Measured on the final build (2026-12-01)

Lighthouse, mobile with simulated throttling, medians:

| Page | Runs | Perf | A11y | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|---|
| `/` | 5 | 99 | 100 | 100 | 100 | 1.68 s | 0 |
| `/product/inbox` | 3 | 99 | 100 | 100 | 100 | 1.58 s | 0 |
| `/pricing` | 3 | 99 | 100 | 100 | 100 | 1.65 s | 0 |
| `/features` | 3 | 99 | 100 | 100 | 100 | 1.57 s | 0 |

The first run after the redesign scored 76 with a 7.2 s LCP. Two causes were fixed:
- **Image weight:** the screenshots were 550 to 680 KB PNGs. They are now WebP (`public/images/product/**/*.webp`), about a third of the size.
- **Lazy loading:** the hero window and its roughly 25 KB texture are now fetched eagerly, and only the dark variant, since dark is the default.

Round 3 acceptance checks, re-measured:

| Check | Result |
|---|---|
| Halftone canvases on the homepage | 0 |
| Homepage text under 12px, outside product screenshots | 0 |
| Clipped boxes at 375, 390, 768, 1280 and 1440px | 0 |
| Product visible in the first viewport at 1280×720 | Yes; the frame starts at 441px |
| Verbatim competitor headlines | 0 |
| Primary CTAs tagged for analytics | 5 on the homepage, 6 on pricing |
| Sitemap | 41 URLs: 10 support comparisons, 8 guides, 8 product pages, 4 solutions, 0 project-management pages |
| Tour captions | All 6 checked against frames of the regenerated video |

## Checks (2026-12-01)
- Build passes, with the branding check.
- 47 tests pass.
- Lint is clean.
- SEO check passes on 78 pages.
- No clipped or overflowing boxes at 390 or 1440px.
- No "open source", "MIT" or "self-host" text on any marketing page, except facts about competitors (Chatwoot, FreeScout, self-hosted Plane).
- The link check fails only on the DNS for `usealbus.app` and `app.usealbus.app`.

## Owner decisions on 2026-12-01 (closing Round 4)
- **Analytics (A5):** the owner will set `NEXT_PUBLIC_PLAUSIBLE_SRC` in the deploy environment. The code, the event tags and the conditional privacy text are in place.
- **Talk to us (C3):** stays email-only, with a prefilled email and a copyable address. No booking link: it will later point at albus's own portal. `NEXT_PUBLIC_BOOKING_URL` stays unset.
- **Design partners (C1):** not yet. The proof row shows checkable facts and takes logos and quotes later without a redesign.

## Still open (owner only; nothing left that can be done from the code)
- **DNS:** point DNS for `usealbus.app` and `app.usealbus.app`.
- **Analytics and booking:** set `NEXT_PUBLIC_PLAUSIBLE_SRC` and `NEXT_PUBLIC_BOOKING_URL`.
- **Legal review:** have terms and privacy reviewed. Only the open-source and self-hosting sentences were removed.
- **Docs app:** the shared `apps/docs` still documents self-hosting in its hidden sections. They're excluded from this site, not deleted.
- **Upstream site:** `apps/site` keeps its own press kit zip.

---

# Round 3: audit, then a plan to win sign-ups (2026-12-01)

## Verdict

The site is fast and accessible: Lighthouse 99/100/100/100 on `/`, `/features` and `/pricing`, with median LCP under 2.0 s. It is not losing people on speed. It is losing them on five things, in this order:

1. **Launch blockers.** None of the links behind the buttons resolve yet. Every page shares an image with the Kaneo logo on it. The press kit names the wrong founder and the wrong product category.
2. **Wrong audience.** 68 of the 93 marketing URLs in the sitemap (73%) target project-management searches. There are 25 "Jira/Trello/Linear alternative" pages, 38 project-management guides and the PM blog posts. There is not one page comparing albus with Intercom, Zendesk, Chatwoot or Help Scout. Search brings the wrong people, and the right people never find us.
3. **No proof.** There are no customer logos, quotes, numbers or stars. Chatwoot's first screen carries "Trusted by 15,000+ businesses", a logo row and GitHub and G2 badges.
4. **No measurement.** No analytics script loads, so nobody can say which page or button loses people.
5. **A borrowed look.** The page follows chatwoot.com section by section, and one headline is copied word for word. On top of that, heavy decoration works against "sleek": 23 halftone canvases on the homepage, three saturated full-width bands and rainbow icon tiles.

Visual polish is the last of these five, not the first. Fixing items 1–4 is mostly copy, assets, config and content work. They should ship before any restyle.

## Method

Each claim below was checked against the shipping build, not the source alone.

- **Build:** `out/` from 2026-11-30 19:42; no source file is newer. It was served by a local CDN-like server (`scratchpad/serve.mjs`).
- **Captures:** headless Chromium at 1440×900 for the home, pricing, features, `/product/inbox`, `/solutions/saas`, `/alternatives`, `/demo` and `/integrations` pages. Also 390×844 (home and pricing), dark mode (home), and the first viewport at 1280×720 and 1536×864. Chatwoot reference captures are from R11.
- **DOM measurements** over CDP: text sizes, clipped boxes, fonts, brand casing and canvas count (`scratchpad/audit/metrics.js`).
- **Links:** DNS lookups and HTTP checks on every outbound host in `out/`.
- **Content:** sitemap URLs grouped by section; share images and press copy read from the build.
- **Independent review:** a separate reviewer with screenshots and code but none of these findings. See §3.4.

Scratchpad paths are under this session's scratchpad (`/private/tmp/claude-501/…/scratchpad/audit/`) and are not kept. The numbers are copied here so this section stands alone.

## 3.1 Findings, ranked by harm to sign-ups

Severity: **Blocker** stops a visitor from signing up or embarrasses the brand. **High** costs sign-ups on most visits. **Medium** costs trust or polish. **Low** is a detail.

| # | Sev. | Finding | Evidence |
|---|---|---|---|
| F1 | Blocker | The sign-up, sign-in, docs and GitHub buttons all lead to hosts that do not resolve. | `usealbus.app` has Cloudflare nameservers but no A records for the apex, `app.` or `docs.` (`dig` empty, curl exit 6). `repository.playbookmedia.io`, linked 7 times as "View on GitHub", does not resolve. The real repository is public at `github.com/PlaybookMediaLLC/kaneo`, with 0 stars, and its name is `kaneo`. |
| F2 | Blocker | Every shared link previews as **Kaneo**. | The `og:image` on every page is `/images/hero.png`, which shows the Kaneo logo, "Kaneo Product Studio", "Andrej" and "All you need. Nothing you don't." The four blog covers in `public/images/blog/*.png` read "Kaneo · Andrej Acevski, Founder, Kaneo · kaneo.app". `pnpm check:branding` reports 0 findings because it does not read images. |
| F3 | Blocker | The press kit misdescribes the company. | `/press` says "albus is an open-source project management platform created by Andrej Acevski." That is the wrong founder and the wrong category, on the page journalists copy from. |
| F4 | Blocker | The "Public roadmap" link in the Resources menu is dead. | It points to `app.usealbus.app/public-project/vlu4ak2w8rs9rn1r4lirj2u1`, a Kaneo cloud project ID carried over in `lib/home.ts` (it was `cloud.kaneo.app`). A product that sells public roadmaps links to one that does not exist. |
| F5 | High | No analytics, so we are flying blind. | `/privacy` says the site uses self-hosted Plausible, and the pricing buttons carry `plausible-event-name` classes, but no Plausible script is loaded on any page (`grep plausible out/index.html` is empty). The privacy page describes tracking that does not run. |
| F6 | High | The content library targets project-management buyers. | 68 of 93 sitemap URLs: 25 `/{tool}-alternative` pages (Jira, Trello, Linear, Asana, Notion, Plane…), 38 `/guides/*` (Gantt charts, critical path, WBS, RACI…) and the PM blog posts. The `/alternatives` intro and meta say "albus Cloud is managed, EU-hosted project management from $4 a month". There are no pages for Intercom, Zendesk, Chatwoot, Help Scout, Front, Crisp, Freshdesk, Gorgias, Canny, Featurebase or Productboard. |
| F7 | High | There is no social proof anywhere. | There are no logos, quotes, case studies or user or install counts. The hero proof chips say "Self-host free" and "34 built in", which are features, not proof. The integrations strip of grey wordmarks sits exactly where visitors expect "Trusted by" logos, so it reads as a fake logo bar. "Most popular" on Cloud Team is hard-coded (`components/landing/pricing-plans.tsx:159`) with no data behind it before launch. That breaks the honesty rule in §2. |
| F8 | High | The homepage reads as a Chatwoot derivative. | It has the same order: announcement pill, hero tabs with two mono "proof" chips at the top right, logo strip, AI numbered tabs, violet band, help center in a yellow frame, use-case tabs. One headline is Chatwoot's verbatim: "The best conversation is the one nobody had to start" (`lib/home.ts:352`). Others are close paraphrases: "Every article in every language" (theirs: "Every category, in every language"), "On your own domain" ("Your domain, SSL included"), "Fewer questions reach the queue" ("Fewer tickets, not just faster replies"). Anyone who has seen Chatwoot will notice, and copied copy is a legal and reputation risk. |
| F9 | High | "Talk to us" is a `mailto:` link. | It appears in the nav, the hero and the closing CTA on every page. `/demo` is one "Email us" button that opens `support@playbookmedia.io`. Visitors without a configured mail client hit a dead end, and nothing captures the lead. |
| F10 | High | The hero headline doesn't say what albus is better at. | "Customer support, feedback and projects. One calm place." lists three categories. The thing only albus does is buried in the subhead: a customer's request becomes a roadmap item, a task and a changelog entry that tells them it shipped. Chatwoot, Intercom and Zendesk stop at the reply. The accent line "One calm place." is set in muted grey, so it reads as disabled text. |
| F11 | Medium | No product is visible above the fold on a common laptop screen. | At 1280×720 the first screen is the headline, the subhead, the buttons and a dot texture; only the tab strip of the product frame peeks in. At 1440×900 the product starts at y≈686. |
| F12 | Medium | Too much decoration works against "sleek". | 23 `<canvas>` halftones on the homepage, 5 dotted divider strips and halftone frames around every picture, in lavender, blue, yellow and green. Three saturated full-width bands sit on one page: violet-300, indigo-600 and amber-300. Amber is especially loud in dark mode. Icon tiles come in five colours in one row, and there are uppercase mono chips. |
| F13 | Medium | Text inside the product mocks is too small to read. | 60 of 296 text nodes on the homepage (20%) are under 12px. The hero inbox mock renders at about 9–10px at 1440 and about 5px at 390. Its "AI summary" text is cut off at the right edge ("comment", "She nov"). |
| F14 | Medium | Mobile: pictures are clipped and one control is covered. | At 390px, three vignettes overflow the right edge: the "AI could not answer" list, the "From Maya Lindqvist" card and the `.env` code block. The loop step cards and the pricing "Compare how it's run" table (cut at "Clou…", "Us, o…") are cut off with no scroll cue. The "Learn more" pill covers the widget launcher in the inbox section. |
| F14a | Medium | Dark mode looks half done. | The hero inbox mock stays white on the graphite page (sampled pixels 244–252). The violet and amber bands get brighter in dark mode (`violet-400`, `amber-400`) while the cards inside them turn dark. |
| F15 | Medium | The same inbox mock appears three times, and the solution pages are thin. | Home hero, `/product/inbox` hero and `/solutions/saas` hero all use one mock. `/solutions/saas` has 119 words: a headline, the mock, three checks, four links and a CTA. There is no workflow, story or proof. |
| F16 | Medium | `/features` reads like a list of gaps. | Every group ends with "Also through the REST API" chips (Macros, SLA policies, Guardrails, Segments…), which tells a support buyer these are missing from the UI. |
| F17 | Low | The brand's spelling and domain vary. | Body copy says "Albus" (4 times on home, plus "Why Albus exists"). The logo, titles, pricing ("albus Cloud handles…") and comparisons say "albus". The support address is `@playbookmedia.io` on 5 pages. British spellings ("Licence", "colours") are mixed with American. |
| F18 | Low | The founder note looks unfinished. | It is set in `ui-serif`, which is New York on a Mac but Times on Windows and Linux, and its later paragraphs are at 70% ink. It has no photo or signature, so a personal note reads as anonymous. |
| F19 | Low | Small inconsistencies. | "1 command to start it" sits beside a 4-line terminal, and "Helm" sits in a row of numbers. The footer has no copyright line or company name. |
| F20 | Low | Alignment slips. | Once scrolled, the header becomes a narrower floating pill: the logo moves from x=220 to x=280, off the column, and page text shows on both sides of it. The integrations strip runs past the column (x≈205–1235 against 221–1219). The `$0` price sits 20px below the other prices because its description wraps. Steps are numbered "01" on home but "1." on `/product/inbox`. |
| F21 | Low | The `/features` side nav goes stale. | Its active group is set only when a group crosses a thin band 20–25% from the top (`components/landing/features-nav.tsx`). After a jump to the top (Home key or a link), no group is in the band, so the last one read stays highlighted. |

What is working and should stay:
- Speed and accessibility.
- The honesty test on vignettes (`lib/vignettes.test.ts`).
- The autoplay rules.
- The information architecture.
- "No feature tiers" pricing.
- The founder-note idea.

## 3.2 Plan

The order is by sign-ups per day of work. Size: **S** ≤ 1 day, **M** 2–4 days, **L** 1–2 weeks. Rules from §2 and R0.1 still apply: claim only what ships, with no invented quotes, logos or numbers.

### Phase A: launch blockers (S each; ship before anything else)

- **A1 Links resolve.**
  - Point DNS for `usealbus.app`, `app.` and `docs.` at their hosts.
  - Set `repositoryUrl` in `branding/config.json` to the real GitHub URL, or stand up the `repository.playbookmedia.io` redirect.
  - Owner decision D1: rename the repository to `albus`.
  - Add `scripts/check-links.mjs` to CI. It collects every external `href` in `out/` and HEAD-checks each host, failing on DNS errors and 4xx/5xx.
- **A2 Albus share images.**
  - Replace `public/images/hero.png` with a 1200×630 albus card: logo, a one-line promise and a crop of the inbox.
  - Give the comparison, guide and blog routes per-page cards built at build time.
  - Replace the four blog covers.
  - Extend `scripts/branding/check.mjs` with a sha256 allowlist for `apps/www/public/images/**`, so an unreviewed raster fails the check the way text does.
- **A3 Press kit.** Rewrite the boilerplate: albus, Yoan, customer support plus the feedback loop. Replace `light.png` and `dark.png` (Kaneo project boards) with albus inbox captures.
- **A4 Public roadmap link.** Point it at albus's own public roadmap once it exists. Until then, remove it.
- **A5 Measurement.**
  - Load the self-hosted Plausible script that `/privacy` already describes, or delete that paragraph.
  - Name events for every "Start free" and "Talk to us" placement (nav, hero, closing, pricing cards).
  - Count a trial start as the event the app records after sign-up, so the funnel runs from visit to trial.
- **A6 One spelling, one domain.**
  - Use lowercase `albus` everywhere, to match the wordmark, and capitalise it nowhere.
  - Move the support address to `@usealbus.app`.
  - Use American English.
  - Remove "Most popular" until there is data behind it.

### Phase B: reach support buyers (L)

- **B1 Support comparisons.** Build 10 pages on the existing `Comparison` type (`lib/comparisons/types.ts`):
  - Intercom, Zendesk, Chatwoot, Help Scout and Front.
  - Crisp, Freshdesk and Gorgias.
  - Canny and Featurebase (the feedback side).

  Each keeps `verifiedOn`, `sources` and an honest note saying where the other tool is better. Rewrite the `/alternatives` intro around support.
- **B2 Support guides.** Write 8–10 guides for real support searches:
  - open-source Intercom alternative
  - self-hosted help desk
  - shared inbox for small teams
  - how to set up a help center
  - customer feedback board
  - public roadmap
  - changelog that notifies requesters
  - AI support agent on your own docs
  - closing the feedback loop
- **B3 Retire the PM library.**
  - Keep the few pages that serve the "projects" pillar, such as GitHub issues on a kanban board and self-hosting with Docker.
  - Redirect the rest with Cloudflare rules (the site is a static export) to the closest support page or guide index, and drop them from the sitemap.
  - Owner decision D2 sets the keep list.

### Phase C: earn trust on the page (M)

- **C1 Proof without invention.**
  - Recruit 3–5 design partners now, in exchange for a discount or extended trial, to earn real quotes and logos.
  - Until then, show proof that is true today:
    - the public repository and licence;
    - security facts that ship (SSO, audit log, GDPR export and erasure, row-level security, EU hosting on the managed plan);
    - the real release cadence from the changelog;
    - a self-host install timed in a recording.
  - Add a "Proof" slot under the hero that takes logos later without a redesign.
- **C2 Show the product working.** Make a 60–90 second recording of the real app: a widget question, then the AI answer and handoff, then the request on the board and the changelog email to the customer. Put it behind a "Watch the 90-second tour" button in the hero. For a new brand with no logos, this is the strongest proof available.
- **C3 "Talk to us" that captures the lead.** Replace `mailto:` with a booking link or a short form. Owner decision D3: Cal.com link, or albus's own portal ("Submit a request"), which also shows the product. The second needs the production workspace from R12a.
- **C4 Hero that says why albus.**
  - Lead with the loop. Candidates for D4:
    - "Answer customers. Then ship what they asked for."
    - "Open-source customer support that closes the loop."
    - "Support, feedback and roadmap in one open-source app."
  - Keep the H1 to two lines at 1280 wide.
  - Cut the top padding so the product frame shows above the fold at 1280×720.
- **C5 Pricing page.** Lead the mobile order with Cloud Team, the plan that starts a trial. Move self-hosted to the last card. Add "What happens after the trial" and "Can I move between cloud and self-hosted" to the FAQ. Pricing level is D5.

### Phase D: an albus look, sleeker (L)

- **D1 One signature, not four effects.**
  - Make the conversation-to-changelog loop the brand motif, drawn as one consistent line diagram.
  - Keep halftone in the hero only (1 canvas, down from 23), and delete the dotted divider strips and the halftone frames around pictures.
  - Use a hairline border with a soft shadow on paper-100 instead.
- **D2 Calmer colour.** Indigo as the single accent on graphite and paper neutrals.
  - Replace the three saturated bands with one dark graphite band for the loop section and lightly tinted surfaces elsewhere.
  - Icon tiles become one style (graphite glyph on a paper tile, indigo when active).
  - Colour is kept for meaning only: green resolved, amber pending, red error.
  - Dark mode gets dark product mocks, and any band that remains is a dark tint, never a brighter one.
- **D3 Own the copy and the order.**
  - Rewrite the copied and paraphrased headlines in F8.
  - Reorder the homepage around the loop: hero, loop, inbox, AI, help center and status, self-host, proof, closing.
  - Merge "Work faster" into the inbox section and the status page into the help center section: 10 sections become 7, and the page shrinks from 9,668px at 1440.
- **D4 Mocks people can read.**
  - Show zoomed crops of the relevant panel instead of the whole app, with text at 12px or more at 1440.
  - Fix the right-edge clipping in the hero summary.
  - On mobile, swap the hero mock for a single cropped conversation.
- **D5 Mobile pass.**
  - Make every vignette `max-w-full`.
  - Give the loop cards snap scrolling with a visible edge fade.
  - Move the "Learn more" pill off the launcher.
  - Below `md`, stack the pricing comparison table by plan.
  - Re-run the clipping script at 375, 390 and 768.
- **D6 Details.**
  - Set the founder note in Geist at a larger size, with a photo and signature.
  - Keep the header on the 1080px column in both states; on scroll, add only a background, a blur and a 1px bottom border (`components/landing/navbar.tsx`).
  - Keep the integrations strip inside the column, as small monochrome icons with names, and label it as integrations.
  - Align the prices with `min-h-[2lh]` on plan descriptions (`components/landing/pricing-plans.tsx`).
  - Use one numbering style for steps.
  - Have the features nav pick the group nearest the top on every scroll, not only on crossing.
  - Add a footer copyright line with the company name and a status link.
  - Fix "1 command" and replace the "Helm" stat.
- **D7 Inner pages.**
  - Give each product page its own hero crop, so the inbox mock is used once.
  - Give each solution page a short scripted workflow and the proof slot from C1.
  - Show API-only items on `/features` once, in a "For developers" block, not under every group.

### Order

A1–A6 (about a week, mostly not code) → C4 and C3 → B1 → C1 and C2 → D1–D3 together, since they touch the same sections → B2 and B3 → D4–D7 → C5.

## 3.3 Acceptance checks

| Check | Today | Target |
|---|---|---|
| External links that fail DNS or HTTP | 4 hosts; 199 distinct URLs, 1,038 links across the built pages | 0, enforced in CI |
| Share images showing another brand | 5 (hero + 4 blog covers) | 0; rasters on the branding allowlist |
| Pages naming another founder or company as ours | 1 (`/press`) | 0 |
| Analytics events on primary CTAs | 0 (no script loads) | Every Start free and Talk to us placement |
| Support-intent share of sitemap URLs | 25 of 93 | ≥ 60%, with 10 support comparisons |
| Verbatim or near-verbatim competitor headlines | 4 | 0 |
| Halftone canvases on the homepage | 23 | ≤ 1 |
| Homepage text nodes under 12px | 60 of 296 | 0 outside decorative mock chrome |
| Clipped boxes at 390px | 3 vignettes + the pricing table | 0 at 375, 390 and 768 |
| Light product mocks on a dark page | Yes (hero) | None |
| Product visible in the first viewport at 1280×720 | No | Yes |
| Homepage sections | 10 | 7 |
| Lighthouse perf / a11y / best practices / SEO, median LCP | 99/100/100/100, < 2.0 s | Unchanged |

## 3.4 Independent review

A separate reviewer (UI-slop review agent) was given the same screenshots, the Chatwoot reference and the code, but none of the findings above. **Its verdict was "block".**

**Where it agreed.** It ranked first that the homepage reads as a Chatwoot reskin, including the verbatim headline. It also agreed on:
- no proof;
- the hero product shot being tiny and below the fold;
- decoration overload;
- mobile clipping;
- the long, same-shaped page with the loop buried at section 4;
- the leftover project-management positioning on `/alternatives`;
- the off-brand support address;
- the generic hero headline;
- the repeated inbox mock.

**What it added, each re-checked against the captures before being merged:**
- the integrations strip reading as a fake logo bar, and spilling past the column (F7, F20);
- the dark-mode hero mock staying white and the bands getting brighter (F14a);
- the mobile pricing table cut off with no scroll cue (F14);
- the header changing width and alignment on scroll (F20);
- the `$0` price baseline (F20);
- the stale `/features` nav (F21);
- "One calm place." in grey reading as disabled (F10);
- the "Helm" stat (F19).

**Where it said more than I can confirm.** It suggested GitHub stars and contributor counts as proof. Today the repository has 0 stars, so that proof only works later. It placed the support address in `packages/mcp/dist/…`, but the source is `supportEmail` in `branding/config.json:359`.

**What it did not check.** Hover and focus states, keyboard reach, reduced motion and load performance. Those were measured in R11 and have not changed.

## 3.5 Owner decisions

| # | Decision | Default if no answer |
|---|---|---|
| D1 | Rename the GitHub repository from `kaneo` to `albus` | Rename. A visitor who clicks "View on GitHub" from albus and lands on `kaneo` wonders whether they are on the right product. |
| D2 | Which PM guides and comparisons to keep | Keep GitHub-issues-kanban and self-host-docker, redirect the rest. |
| D3 | "Talk to us" target | Cal.com booking link now; albus's own portal once the production workspace exists. |
| D4 | Hero headline | "Answer customers. Then ship what they asked for." |
| D5 | Price level | Unchanged, but note: Cloud Team is $4.17 per user per month against Chatwoot's $19 per agent. To a support buyer that can read as a hobby tier. Worth testing once A5 measures anything. |

---

# Round 2: match Chatwoot's craft, not only its structure

Round 1 copied the skeleton: section order, ruled rail, mega menus, product
and solution routes, pricing. A side-by-side capture at 1440×900 on
2026-11-30 shows the remaining gap is craft. Chatwoot gives each idea its own
small picture, makes its lists interactive, and uses colour to split a long
page into acts. Our homepage reuses 7 full-app screenshots across 14
placements and repeats one template section after section.

## Round 2 progress

| Item | State | Notes |
|---|---|---|
| R1 Fixes | Done | `home.seo` feeds `app/layout.tsx`; self-host facts are `1` command, the computed integration count (34, the same figure `/integrations` shows) and Helm; stale `out/` deleted. |
| R2 Hero | Done | Indigo halftone, indigo primary (global `--primary`, light indigo-600 / dark indigo-400; both pairs are in `check-contrast`), proof chips on the frame, tab icons, 6s autoplay. |
| R3 FeatureTabs | Done | `components/landing/home/feature-tabs.tsx` on `hooks/use-autoplay.ts`; the static `FeatureList` is gone. |
| R4 Vignettes | Done | 26 files in `components/landing/vignettes/`, strings in `lib/vignettes.ts`, keyed in `registry.tsx`. `lib/vignettes.test.ts` fails if a vignette lacks a `// Code:` header or the path does not exist. Help-center point 3 reuses the assistant-answer vignette; search insights and freshness alerts are not drawn, since no point claims them. |
| R5 Rhythm and bands | Done | `band.tsx` (violet, indigo, amber); flanks show from `xl`, and homepage `main` clips the overflow. Badges carry icons. |
| R6 Use-case playback | Done | `chat-playback.tsx`; timing in `lib/playback.ts` with a test. The agencies script uses tasks and time entries, not brands, which are still unverified. |
| R7 Marquee | Done | Wordmarks, with a link to all integrations; static and wrapped under reduced motion. |
| R8 Widget | Built, off | Gated on the build-time `NEXT_PUBLIC_MESSENGER_SCRIPT_URL` (the widget's `sdk.js` URL) instead of a brand config key, so the shared branding package is untouched. The privacy line renders only when it is set. Turn it on by setting that variable for the build. |
| R10 Display face | Decided: keep Geist | Reviewed after R2–R5 landed, as D4 asked. Headings already use Geist at 700 with -0.045em tracking. A second face would add a font dependency and a brand asset to review, and it would not close any gap from R0. |
| Icons | Done | `components/landing/home/icon-tile.tsx`: one mark for the whole site, a tinted gradient tile with a heavier glyph stroke. Used by section badges, card labels, hero tabs and proof chips, channel tiles, the source list, use-case tabs, the navbar mega menu and the mobile menu (which used dots before). Each area keeps its colour: inbox blue, AI and feedback violet, help center amber, status and projects emerald, resources grey. |
| Review fixes | Done | Correctness review: halftone redraws on theme toggle; widget strings now match `packages/widget/src/ui/HomeView.tsx`; the invented "Handed to the team" label is gone; autoplay respects a tab that opens hidden; the help-center point uses the real Knowledge settings panel, so no vignette repeats on the homepage. Accessibility review: loop cards pass contrast; each band sets a visible focus colour; violet band text passes contrast in dark mode; hero focus rings are no longer clipped; every autoplaying tab set has a stop button and the marquee has a pause button (WCAG 2.2.2); pictures are hidden from assistive tech, and each point's text is read first. The autoplay rules now live in `lib/autoplay.ts` as a pure reducer, tested in `lib/autoplay.test.ts`; `useAutoplay` and chat playback both follow reduced-motion changes made during a visit. |
| R11 Verification | Done | Every measured check passes on the final code (2026-11-30), including median LCP under 2.0 s on every page. Captures exist both by section and at identical scroll positions. The widget wiring is verified against a stub. The narrated video, the PR and switching the widget on are deferred by the owner (R12a). |
| R9 Inner pages | Done | Product pages whose three rows each have a vignette (AI, help center, feedback, roadmap and changelog) open them as `FeatureTabs`; inbox, status, projects and widget keep the text grid. Their hero screenshots are readable at that size, so they have no hero vignette. Pricing is in the rail with the strip, FAQ (and FAQ JSON-LD) and the closing band; `/features` marks the group on screen. |

Correction to G4: the hero halftone does render in a real browser. The first captures loaded the dev server via `127.0.0.1`, which Next blocks for dev assets, so the page never hydrated and no canvas was drawn. The hero now uses indigo ink at a higher density anyway.

## R0. Findings

| # | Area | chatwoot.com | apps/www today |
|---|---|---|---|
| G1 | Section visuals | One idea per visual: a source graph for "learns from your sources", a flow chart for "fewer tickets", one call card, one help-center card | Cropped full-app screenshots. At section size the UI text is about 6px, and the sections look alike |
| G2 | Feature lists | The 01–04 list works as tabs: the active item expands, a progress line runs, the visual changes | Static numbered list beside one static screenshot |
| G3 | Colour | Three saturated full-bleed bands (violet AI, green voice, yellow self-host) whose pixel edges spill past the rail | Pale tints only. Below the hero the page stays grey on white until the dark band near the end |
| G4 | Hero | A pixel field in brand blue you can actually see; blue primary CTA; GitHub and G2 proof chips overlapping the product frame | Halftone at 20% ink barely shows; graphite CTA; proof is a grey text line |
| G5 | Card rows | Each card has a small UI on top (Monitors list, Copilot draft, Scenario steps; Macro, Automation, Translate) | Text only |
| G6 | Use cases | Each industry tab plays a scripted conversation from start to finish | Static crops of the same screenshots |
| G7 | Repetition | Each image appears once | `inbox.png` 3×, `feedback.png` 3×, `assistant.png`, `help-center.png` and `board-light.png` 2× each |
| G8 | Logo strip | One quiet marquee row | 16 bordered cells: 2 rows on desktop, 8 on mobile. Reads as a table |
| G9 | Self-host stats | 40K stars · 400+ contributors · SOC 2 · GDPR | "2 · 0 · Helm". A large "0" reads as a weak number |
| G10 | Dogfooding | Its own "Chat with us" widget on every page | None, though we ship a messenger widget |
| G11 | Inner pages | Pricing sits inside the rail with plan rows and a closing band | Pricing sits outside the rail, with no FAQ and no closing band. The `/features` sticky anchor nav does not highlight the current section |
| G12 | Type | A display face (Haskoy) for headings, Inter for body | Geist for both |

Bugs found along the way:
- The site `<title>` and description read "albus: Project management that doesn't become the project". `app/layout.tsx:8` reads the shared `landing.seo` (`i18n/en-US.json:4413`). That is apps/site's old Kaneo positioning, and it contradicts the hero.
- `out/` holds an export of an older design (mono eyebrows, HTML mocks). It is git-ignored, but it misleads anyone who serves it to check the site.

## R0.1 Rules for this round

- **Kept from Round 1:** the warm palette, the rail and the honesty rule. Every claim maps to §2. No invented logos, testimonials, ratings or star counts. The GitHub link resolves to `repository.playbookmedia.io`, so there is no public star count to show.
- **Changed:** real screenshots stay in the hero and in product-page heroes, which is also what Chatwoot does. Below the fold, sections use **vignettes**: small HTML compositions that each show one idea. A vignette may use only strings, states and styles that exist in the product, and its file header names the §2 code path it shows. Reviewers reject a vignette without one.
- **Colour:** at most three saturated bands on the homepage, one per act.
- **Motion explains, it doesn't decorate:** autoplay runs only while the element is in view and the tab is visible. Hover or focus pauses it, a click stops it, and `prefers-reduced-motion` shows the final state with no timers.
- **No new dependencies:** Base UI `Tabs` and `Accordion`, the `Halftone` canvas, `FadeIn`, `ClosingCta` and Tailwind keyframes cover all of it.

## R1–R10. Workstreams

**R1. Fixes** (S)
- Give www its own SEO title and description in `lib/home.ts`, matching the hero, and read them in `app/layout.tsx`. Leave the shared `landing.seo` alone, because apps/site still uses it.
- Self-host facts that read as strengths, computed rather than typed: the integration count from `lib/integrations.ts` (37 today), one command (`docker compose up -d`), the Helm chart. Drop "0 extra services" and move "Redis is optional" into the sub line.
- Delete the stale `out/`.

**R2. Hero** (M)
- Halftone ink in indigo at a density you can see, spilling past the rail on desktop, with the product frame sitting on it.
- Primary CTA in indigo-600, the palette's one accent (§1, polish rule 1), in the hero and the navbar. Graphite stays for secondary actions.
- Two proof chips overlapping the frame's top edge, each a fact we can verify: "Open source" and "37 integrations" (computed).
- Tabs get an icon each and an indigo underline on the active one. They autoplay every 6s while in view and stop at the first interaction.

**R3. Interactive feature lists** (M): `kit.tsx` `FeatureList` becomes `FeatureTabs`
- Vertical Base UI tabs. Collapsed items show the number and title. The active item shows the body, "Learn more" and a progress hairline, and the panel beside it swaps to that point's vignette.
- 7s per item, under the motion rules above. Base UI provides arrow-key navigation; set `aria-orientation="vertical"`.
- Each point in `lib/home.ts` gets a `visual` key. The assistant, inbox and help-center sections use it.

**R4. Vignettes** (L): `components/landing/vignettes/`, one file each, display only, no fetching

Fixture names continue those in the screenshots (Maya Lindqvist, Harbor Freight Co.), so the whole page follows the same customer.

| Section | Vignettes (one per point or card) | §2 path |
|---|---|---|
| Assistant points | Sources (help article, PDF, changelog, status page) feeding the assistant · a widget answer with cited-article chips · a handoff card with a private note · an AI summary in a thread | `quills/assistant/*`, `widget/kb-ask.ts` |
| Assistant band | Flow: question → answered / handed off / unanswered → knowledge gap → new article. Labels only, no made-up numbers | assistant analytics, content-gap suggestions |
| Assistant cards | Knowledge-gap list · a conversation snippet with "Add as vote" · the model provider picker | `quills/assistant/*`, feedback signals |
| Inbox | Channel icons (chat, email, portal, GitHub, API) converging on one queue · a brand-themed widget · an email thread shown as chat · a GitHub issue becoming a conversation · the `curl` block (exists) | `packages/widget`, `quills/inbound`, `support/github-inbox.ts` |
| Workflows cards | Triage queue · a duplicate-merge suggestion · a "Priya is replying" collision pill | `quills/support/*`, feedback merge |
| Loop (signature) | One request followed end to end: conversation → post with 61 votes → roadmap column → linked task → changelog entry, "61 people notified" | `quills/feedback/*`, `task`, `quills/releases` |
| Help center | Language pills · a `help.yourco.com` domain bar with a lock · a search-insight card ("SAML: 14 searches, no result") · a freshness alert | `content/help-center/*`, `operations/domains.ts` |
| Status | Component list with one incident card. Uptime bars only if status history is stored | `content/status/*` |

`shortcut:` vignettes drift as the app changes. Each file names the app component it mirrors, and the ui-review checklist gets a "refresh vignettes" item.

**R5. Rhythm and bands** (M)

Each section gets its own composition:

| Section | Composition |
|---|---|
| Integrations | Marquee row (R7) |
| Assistant | FeatureTabs → **violet band** holding the flow vignette → three vignette cards |
| Inbox | Channel cluster beside the heading → FeatureTabs with the visual on the left |
| Loop | Full-width animated stepper on an **indigo band**. This is the feature Chatwoot lacks, so it gets the most room |
| Workflows | Three vignette cards |
| Help center and status | FeatureTabs, then a slim status strip |
| Use cases | Tabs with chat playback (R6) |
| Founder letter | Unchanged |
| Open source | An **amber band** replaces the graphite one; the terminal mock stays dark |

- On desktop, each band's halftone edges spill 48px past the rail. Band text passes `contrast:check`.
- Section badges gain one lucide icon per area. We keep our pill shape; the notched tag is Chatwoot's.

**R6. Use-case playback** (M)
- `ChatPlayback` shows messages one at a time: a 600ms typing indicator, then about 1.2s between messages. It plays once each time its tab opens. With reduced motion it shows the whole transcript.
- One script per tab in `lib/home.ts`, each ending in a shipped feature. SaaS: SSO loop → the assistant answers from an article → billing goes to the team. Product teams: a request → "added your vote" → a changelog notice. Agencies: a per-client brand on the widget, only once brands are verified (§2). Open source: a GitHub issue → a conversation → a linked task.
- Add the primary CTA under the bullets.

**R7. Integrations marquee** (S)
- One row: a duplicated list on `translateX(-50%)` keyframes with an edge-fade `mask-image`. Under reduced motion it becomes a static wrapped row.
- Text wordmarks until the marks pass asset review (§0), then monochrome SVGs.
- Computed label: "Connects to the 37 tools you already run".

**R8. Dogfood the widget** (S, once D3 is settled)
- Load the albus messenger on every www page, pointed at the team's own workspace, so visitors get chat, help-center answers and feedback.
- Gate it on `NEXT_PUBLIC_MESSENGER_SCRIPT_URL`; it renders nothing until that is set. A script tag works with static export. Add a line to the privacy page.

**R9. Inner pages** (M)
- Product template: a FeatureTabs section, and a hero vignette wherever the full screenshot is unreadable. The closing band already exists.
- Pricing: put it inside the rail, add an "Every feature on every plan" strip (our plans have no feature tiers), an FAQ accordion with FAQ JSON-LD, and the closing band.
- `/features`: highlight the current section in the sticky anchor nav.

**R10. Display face** (optional, D4)
- A display grotesk for H1 and H2 only, open-licensed and self-hosted through `@fontsource`. Default: keep Geist and look again after R2–R5.

## R11. Verification (in addition to §9)

Results on 2026-11-30, final code. Each line says what ran and what it showed.

**Build and static checks**
- `pnpm build` exits 0 with 279 static pages, including the branding packaging step.
  - It had been failing because the compile task's cache stored `.next/**`, including a running `next dev`'s `.next/dev` (about 570 MB per step), which filled the disk.
  - `vite.config.ts` now excludes `!.next/dev/**`.
- Typecheck, lint (309 files), 47 tests, `contrast:check`, `seo:check` (167 pages) and `branding:check` (0 findings) all pass.

**Lighthouse (§9 targets: performance ≥ 90, accessibility 100, CLS < 0.05, LCP < 2.0 s)**

Lighthouse 12, mobile, nine runs per page, on the final build (after the last text change). `out/` is served like a CDN: brotli, plus immutable caching for hashed assets.

| Page | Perf | A11y | Best practices | SEO | LCP median | Slowest run | CLS |
|---|---|---|---|---|---|---|---|
| `/` | 99 | 100 | 100 | 100 | 1.87 s | 2.02 s | 0.002 |
| `/features` | 99 | 100 | 100 | 100 | 1.61 s | 1.70 s | 0 |
| `/pricing` | 99 | 100 | 100 | 100 | 1.70 s | 1.87 s | 0 |

All three medians are under 2.0 s. Three of the nine homepage runs land at 2009–2018 ms; the build just before had all 27 runs under 2.0 s, so that spread is run-to-run noise.

What moved LCP, in order of effect:
1. The client navbar no longer imports the shared i18n file. It shipped all 230 KB of it (56 KB compressed) to every page.
2. Fumadocs' CSS moved out of the stylesheet every page loads. Marketing CSS went from 37 to 29 KB compressed.
   - `app/site.css` now holds the site's styles. `globals.css` is Tailwind plus `site.css`.
   - `documentation.css` is Tailwind, then fumadocs, then `site.css`, in the old order.
   - Pixel diffs against before the change: 0.00% on 10 docs captures (light and dark) and 0.00% on 36 marketing captures (3 widths, both themes, 4 pages).
   - Trade-off: docs pages download the shared CSS twice (29 KB compressed). Giving docs their own root layout would remove that.
3. Geist Mono loads only on docs pages.
4. The hero screenshot is no longer marked `priority`.
5. Halftone canvases draw only near the viewport.

Tried and dropped:
- `experimental.inlineCss`: Next copies the CSS twice more into the hydration payload.
- Preloading Geist through `next/font`.

Both measured slower. The host must serve brotli or gzip; without it, LCP is 8–11 s.

**§9 checks**
- **Keyboard**, scripted against the production build:
  - All 22 tab stops from the top show a focus indicator.
  - The mega menu opens with Enter and closes with Escape.
  - Arrow keys move between hero tabs, and choosing one stops the autoplay.
  - The stop buttons are focusable and work.
  - On mobile, the menu button shows a focus ring, Enter opens the menu, and Escape closes it.
- **Visual matrix:**
  - Home, `/features`, `/pricing` and `/product/ai` at 375, 768, 1280 and 1536 px, light and dark: no horizontal overflow in any of the 32 combinations.
  - Screenshots were reviewed at tablet, small-phone dark, wide dark and 1280 light.
- **Reduced motion:**
  - With it on, home, `/pricing`, `/product/ai` and `/features` have no running animation over 50 ms and no element left with a non-identity transform, after scrolling each page from top to bottom.
  - Control run with it off: the same probe finds the hero progress line, the marquee and the status ping, so it does detect motion.
  - Turning it on during a visit stops autoplay and chat playback.
- **Accordions:** the pricing FAQ is reached by Tab and shows a focus ring; Enter opens it and Space closes it.
- **Docs header in a branded `pnpm build`:** shows the albus logo (`logo-light.svg`, `aria-label="albus"`). The "Kaneo" logo seen during the CSS work came only from experiment builds that skipped the branding step.
- **Independent review:** a correctness reviewer and an accessibility and motion reviewer read the change. Their findings are fixed and listed in the progress table.
- **Narrated video evidence** (AGENTS.md): skipped at the user's request on 2026-11-30.

**R11 checks**
- **Side-by-side capture:**
  - Seven matched sections of chatwoot.com and `apps/www` (hero, AI, inbox, signature section, help center, use cases, self-hosting), each at 1440×900 and 390×844, with reduced motion on. Taken again after the last visual change.
  - A second set at identical scroll positions, as written above: both sites every 900 px at 1440×900 (11 shots each) and every 844 px at 390×844 (14 shots each).
  - At 1800 px, for example, both show a numbered feature list beside a diagram, followed by a saturated band holding a flow chart.
  - Deviations from the wording above:
    - Taken with the Playwright Chromium binary, which `@kaneo/browser-test` also drives, through a small CDP script rather than through that package.
    - Not attached to a PR, because none is open. The images live outside the repo, since binaries are not committed.
  - What the captures show against R0:

    | Gap | Now | Captures |
    |---|---|---|
    | G1 Section visuals | 26 vignettes, one idea each | AI, inbox, help center |
    | G2 Feature lists | FeatureTabs: the active point opens, a progress line runs, the picture changes | AI, inbox, help center |
    | G3 Colour | Violet, indigo and amber bands; halftone flanks from `xl` | AI, signature section, self-hosting |
    | G4 Hero | Indigo halftone and CTA, proof chips on the frame edge, icon tabs | hero |
    | G5 Card rows | A vignette on every card, with an icon label | AI, workflows |
    | G6 Use cases | Scripted chat playback per tab | use cases |
    | G7 Repetition | Screenshots only in the hero; each vignette appears once on the homepage | all |
    | G8 Logo strip | One scrolling row with a pause button, static under reduced motion | hero (below the fold) |
    | G9 Self-host stats | 1 command · 34 integrations · Helm | self-hosting |
    | G10 Dogfooding | Off by design until a production workspace exists (D3). Wiring verified: a build pointed at a stub `sdk.js` loads the script lazily, calls `Quills("init")` and shows the privacy-page line. A build without the variable has neither. | not visible yet |
    | G11 Inner pages | Pricing in the rail with FAQ and closing band; `/features` marks the section on screen | pricing, features |
    | G12 Type | Geist kept (R10) | all |
- **Motion**, measured in the production build with reduced motion off:
  - Parked at the footer for 16 s, no autoplay timer fires.
  - At the hero, it advances every 6 s, firing 2 times in 14 s.
  - At the assistant section, it advances every 7 s, firing 2 times in 16 s.

  This check found and fixed a bug: the hero never autoplayed on a 900 px-tall screen, so a block now counts as in view at 25% visible. The rules are unit-tested in `lib/autoplay.test.ts`.
- **Budget:**
  - FeatureTabs, ChatPlayback and LoopStepper, with their helpers, are 5.0 KB gzipped (budget 10 KB).
  - Homepage JavaScript went from 272 KB to 232 KB compressed.
  - The homepage loads one screenshot, the hero's active tab. LCP is the hero heading, painted at about 1.2 s in a real browser.
- **Honesty:** `lib/vignettes.test.ts` checks that all 26 vignettes name a code path that exists. The flow vignette's outcomes now use product strings: "{{name}} resolved this conversation" from the inbox, "Connecting you with the team…" from the widget, and "The AI could not answer". The invented "Handed to the team" is gone from every vignette.

## R12. Order

| PR | Scope | Size |
|---|---|---|
| 1 | R1 fixes | S |
| 2 | R2 hero and R7 marquee | M |
| 3 | R3 FeatureTabs, R4 assistant vignettes and the violet band (sets the pattern) | L |
| 4 | Remaining R4 vignettes and R5 rhythm and bands | L |
| 5 | R6 use-case playback | M |
| 6 | R9 inner pages | M |
| 7 | R8 widget, after D3 | S |
| — | R10 display face | Optional |

## R12a. Owner decisions on 2026-11-30 (closing Round 2)

- **Narrated video evidence** (AGENTS.md): skipped, by the owner's decision.
- **Pull request:** not opened yet. The changes stay uncommitted on `feat/albus-rebrand` for the owner to review. The R11 captures go on the PR when it is opened.
- **Widget (R8, D3):** stays off until a production workspace exists. Turn it on by setting `NEXT_PUBLIC_MESSENGER_SCRIPT_URL` in the deploy. The wiring is verified against a stub (R11).

## R13. Decisions taken by default (change if wrong)

1. **D1, vignettes below the fold** instead of screenshots everywhere. This reverses the "never mock-ups" note in `lib/screenshots.ts` for sections only. The honesty rule becomes "every string and state in a vignette exists in the product".
2. **D2, indigo primary CTA** instead of graphite.
3. **D3, widget on www** waits for a production workspace id and renders nothing until one exists.
4. **D4, keep Geist**: no display face for now.
5. **D5, bands:** violet (AI), indigo (loop), amber (self-host).

---

# Round 1 (done)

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
