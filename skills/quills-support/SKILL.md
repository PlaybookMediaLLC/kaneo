---
name: quills-support
description: Integrate Kaneo's Quills AI support agent & feedback widget (AI chat, deterministic human handoff, KB Ask, help center, feedback, roadmap, changelog, signed identity, and portal SSO) into Next.js, Vite, React, Tauri, Swift (iOS/macOS), Vue/Nuxt, Svelte/SvelteKit, Solid, Astro, Angular, Electron, Capacitor, React Native/Expo, Android, Flutter, or any HTML/CMS app safely and verify it end-to-end.
---

# Quills Support Agent Integration

Integrate Kaneo's embeddable Quills AI support agent & feedback widget into any web, desktop, or native app cleanly, securely, and with full verification.

## 1. Gather or redeem workspace configuration

- If the user gave a short-lived pairing code (`qbi_…`), redeem it immediately (works twice, expires in 15 minutes, and turns the widget on):

  ```sh
  curl -fsS -X POST "<API_BASE>/quills-public/<WORKSPACE>/widget/install-context" \
    -H "Content-Type: application/json" \
    -d '{"code":"<PAIRING_CODE>"}'
  ```

  Returns `signingSecret`, `tabs`, `portalEnabled`, `widgetSignIn`, `userAttributes`, and `manualSegments`.
- Otherwise check existing env vars or ask for the Kaneo API URL, workspace slug, and either a pairing code (**Share › Widget embed › Create install code**) or the server-only widget secret (**Settings › Login**).

## 2. Secret hygiene (non-negotiable across ALL platforms)

- Store `signingSecret` **only** in a server-side env var (`QUILLS_WIDGET_SECRET`) inside a gitignored file (e.g. `.env.local`).
- Never place `QUILLS_WIDGET_SECRET` in `NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*`, `EXPO_PUBLIC_*`, client JS/TS, Rust/Tauri binaries, Electron renderer/preload, Swift/Xcode bundles, Android/Gradle configs, Flutter/Dart code, git commits, or stdout.
- Desktop and mobile client binaries (**Tauri, Electron, Wails, Swift, React Native/Expo, Capacitor, Android, Flutter**) MUST fetch short-lived signed HS256 JWTs (`exp <= iat + 3600`, prefer `600s`) from their authenticated remote backend (or operate anonymously when signed out).
- Never pass unsigned `{ id, email }` to `identify` — Kaneo refuses unsigned identities.

## 3. Wire server-side identity signing

Add an uncached endpoint (e.g. `GET /api/support/token`) returning `204` (`Cache-Control: private, no-store`) when unauthenticated and `200 { token }` (`Cache-Control: private, no-store`) when signed in:

- **Node.js / Next.js (Node & Edge) / Remix / TanStack Start / SvelteKit / Astro / Nuxt / Hono / Workers / Bun / Deno**:
  Use `createQuillsWebTokenHandler` or `signQuillsIdentityToken` from `@quills/widget/server` (or `createQuillsTokenRoute` from `@quills/widget/next/server`) — zero runtime dependencies, Web Crypto `crypto.subtle`.
- **Go / Python / Ruby / PHP / Rust / C#**:
  Sign HS256 with stdlib HMAC-SHA256 (`sub`, `email`, `iat`, `exp <= iat + 3600`, optional `name`, `avatarURL`, `companies`, and ONLY `traits`/`segments` present in `userAttributes`/`manualSegments`).

## 4. Detect framework and mount the support agent

- **Next.js (App Router / Pages Router):**
  - Install `@quills/widget`.
  - Add `createQuillsProxyRewrite(process.env.QUILLS_API_URL!)` from `@quills/widget/next/server` inside `next.config.ts` `rewrites().beforeFiles`.
  - Mount `<QuillsNextSupport instanceUrl={...} workspace={...} pathname={usePathname()} excludePaths={["/embed/*"]} userKey={user?.id} />` from `@quills/widget/next` in a root client component.
- **Vite (React or Vanilla TS):**
  - Install `@quills/widget`. Add `quillsDevProxy({ apiUrl })` from `@quills/widget/vite` to `vite.config.ts`.
  - React: mount `<QuillsSupportAgent />` from `@quills/widget/react` (`mode="support"`, `initialView="chat"`).
  - Vanilla TS: call `Quills.init({ instanceUrl, workspace, mode: "support", initialView: "chat" })` from `@quills/widget`.
- **React 18 & 19 (any bundler):**
  - Use `<QuillsSupportAgent />` / `<QuillsWidget inline? />`, `useQuillsSupport()`, `useQuillsState()`, and `useQuillsEvent()` from `@quills/widget/react`.
- **Tauri v2 (macOS, Windows, Linux, iOS, Android):**
  - Install `@quills/widget`.
  - Mount `Quills.init({ instanceUrl, workspace, mode: "support", initialView: "chat" })` (or `<QuillsSupportAgent />`) and call `attachTauriBridge({ openExternalUrl: openUrl, onBadgeCount, onNotify, appInfo })` from `@quills/widget/tauri`.
  - Update `src-tauri/tauri.conf.json` `app.security.csp` using `buildTauriCsp(kaneoOrigin)` so `script-src`, `frame-src`, `connect-src`, and `style-src 'unsafe-inline'` allow Kaneo. If the workspace locks `allowedOrigins`, add `tauri://localhost` (macOS/Linux/iOS) and `http://tauri.localhost` (Windows/Android).
- **Swift (iOS 15+ & macOS 12+):**
  - Add SwiftPM package `https://github.com/PlaybookMediaLLC/quills-swift.git` (`QuillsKit` + `QuillsWidget`).
  - SwiftUI: attach `.quillsSupportSheet(isPresented:configuration:identityToken:controller:)` or embed `QuillsSupportView`.
  - UIKit/AppKit: present `QuillsWidgetViewController` (iOS) or `QuillsWidgetNSViewController` (macOS).
  - Headless native UI: use `QuillsClient` (`startConversation`, `sendMessage`, `handoffConversation`, `askHelpCenter`, `unreadCount`).
- **Vue 3 / Nuxt 3+:** `app.use(QuillsVuePlugin, { instanceUrl, workspace, mode: "support", initialView: "chat" })` from `@quills/widget/vue`.
- **Svelte 4/5 & SvelteKit:** `<div use:quillsSupport={{ instanceUrl, workspace, pathname: $page.url.pathname }} />` and `$quillsState` from `@quills/widget/svelte`.
- **Solid / SolidStart:** `mountQuillsSupport(...)` and `subscribeQuillsState(...)` from `@quills/widget/solid`.
- **Astro, Angular, Lit, Qwik, HTMX, Rails, Django, Laravel, WordPress, Webflow, Shopify:**
  Import `@quills/widget/element` and render `<quills-support instance-url="..." workspace="..." theme="auto"></quills-support>`, or drop in `<script src="<API_BASE>/quills-public/<WORKSPACE>/widget/sdk.js" defer></script>`.
- **Electron / Wails / Capacitor:**
  Use `@quills/widget/electron` (`attachElectronBridge`) or `Quills.setNavigateHandler(...)` wired to `shell.openExternal` / `BrowserOpenURL` / `@capacitor/browser`.
- **React Native & Expo:** Install `@quills/react-native` and render `<QuillsSupportModal />` / `<QuillsSupportView />` or use `QuillsNativeClient`.
- **Kotlin / Android & Flutter:** Use `packages/quills-android` (`QuillsSupportSheet` / `QuillsClient`) or `packages/quills-flutter` (`QuillsSupportSheet` / `QuillsClient`).

## 5. Verify before finishing

1. **Public widget availability:**
   ```sh
   curl -fsS "<API_BASE>/quills-public/<WORKSPACE>/widget/config.json"
   ```
   Confirm `"enabled": true`.
2. **Dry-run JWT verification (zero DB writes):**
   ```sh
   curl -fsS -X POST "<API_BASE>/quills-public/<WORKSPACE>/widget/verify-token" \
     -H "Content-Type: application/json" \
     -d '{"ssoToken":"<SAMPLE_JWT>"}'
   ```
   Confirm HTTP `200`, `"valid": true`, and `"warnings": []`.
3. **App checks:** Run typecheck/lint/unit tests and confirm the support agent opens cleanly with zero console, CORS, or CSP errors.
