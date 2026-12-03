# Accessibility Conformance Report (WCAG 2.2 AA) — Quills Widget, Customer Portal & Launch Readiness Flows

**Product:** Quills (Playbook Media / Kaneo) Support Widget (`@quills/widget`), Customer Portal, and Teammate & Workspace Settings Flows (`apps/web`)  
**Standard:** Web Content Accessibility Guidelines (WCAG) 2.2 Level A and Level AA  
**Last Updated:** 2026-12-02  
**Scope:**
- Embedded host launcher facade and widget iframe views (Home, Messages/Chat, Help Center, Feedback, Updates)
- Customer portal shell & pages
- Founder Launch Checklist & workspace preset onboarding (`team-home/parts/get-started.tsx`)
- Verified Releases list, detail, and approval workflow (`team-releases/`)
- Custom Roles editor, invite role selector, Task Share dialog, and Limited Collaborator "Shared with me" views (`roles.tsx`, `invite-team-member-modal.tsx`, `members-table.tsx`, `share-task-dialog.tsx`, `shared.tsx`)
- Agency Workspace Ownership Transfer initiate dialog & nominated-member confirmation banner (`workspace-general-page.tsx`, `transfer-ownership-row.tsx`)
- White-Label branding, custom raster widget launcher icon upload, and custom email sending domains (`settings-branding-page.tsx`, `launcher-icon-row.tsx`, `domains-section.tsx`, `domain-form.tsx`, `domain-rows.tsx`)

---

## Summary of Controls & Conformance

| Criterion | Level | Status | Implementation Notes |
|---|---|---|---|
| **1.1.1 Non-text Content** | A | Supports | Decorative icons (`lucide-react`) use `aria-hidden="true"`; interactive icon buttons carry localized `aria-label`s (including the raster launcher icon upload trigger, remove button, and task comment edit/delete controls); uploaded portal logos, favicons, and widget launcher icons include descriptive `alt` text and fall back gracefully to accessible default icons on error. |
| **1.3.1 Info and Relationships** | A | Supports | Semantic `<header>`, `<nav>`, `<main>` / `role="main"`, `<footer>`, `<section aria-labelledby>`, logical heading hierarchy, programmatic `<Label htmlFor={useId()}>` / `<FieldLabel>` / `aria-label` associations across all dialogs and tables (Add Sending Domain, Ownership Transfer, Roles editor, Members role selector, Share Task dialog, Verified Releases), and proper `role="dialog"` / `role="status"` / `role="alert"` landmarks. |
| **1.4.1 Use of Color** | A | Supports | DNS verification states (`found`, `missing`, `mismatch`, `doubled-name`, `proxied`), platform-sender fallback indicators, release draft/approved/shipped badges, and built-in role badges convey state with explicit text labels and icons — never color alone. |
| **1.4.3 Contrast (Minimum)** | AA | Supports | Automatic WCAG 2.x luminance contrast clamping (`ensureAccessibleForeground` / `ensurePortalThemeContrast`) enforces ≥ 4.5:1 text contrast regardless of custom workspace brand colors in both light and dark modes; teammate settings screens use semantic theme tokens meeting AA ratios. |
| **1.4.10 Reflow & 1.4.13 Content on Hover or Focus** | AA | Supports | Widget reflows to full-viewport sheet on mobile (`<= 760px`); greeting bubble is dismissible via button (`28×28px`) or `Escape`; launcher and greeting automatically yield (`quackback-occluded`) when overlapping focused host inputs or `[aria-invalid="true"]` / `[role="alert"]` errors. Settings cards, checklists, release details, and domain DNS tables reflow cleanly at 320px viewport width without horizontal clipping. |
| **2.1.1 Keyboard & 2.1.2 No Keyboard Trap** | A | Supports | Every widget, portal, and M6 settings action operates via keyboard alone; floating widget panel and modal dialogs (`DialogPopup`) trap Tab/Shift+Tab while open, close via `Escape`, and restore focus to the triggering element. Hidden file inputs (`LauncherIconRow`) are triggered via keyboard-focusable `<button type="button">` controls. |
| **2.4.1 Bypass Blocks** | A | Supports | Portal shell renders a keyboard-focusable **Skip to main content** link targeting `#portal-main-content`; teammate pages use `<PageFrame variant="app" landmark={false}>` inside the workspace shell's single `<main>` landmark. |
| **2.4.7 Focus Visible & 2.4.11 Focus Not Obscured** | AA | Supports | Explicit 2px `:focus-visible` rings (`focus-visible:ring-2 focus-visible:ring-ring`) on all interactive elements (buttons, links, inputs, textareas, selects, checkboxes, `[tabindex]`), plus `@media (forced-colors: active)` Highlight rings and host-form occlusion avoidance. |
| **2.5.8 Target Size (Minimum)** | AA | Supports | Launcher (`40×40px`), launcher icon upload button (`36×36px` / `size-9`), panel close (`32×32px`), greeting dismiss (`28×28px`), and modal/form action buttons meet or exceed the `24×24px` AA minimum target size. |
| **3.3.1 Error Identification & 3.3.3 Error Suggestion** | AA | Supports | `<PortalForm>` and workspace settings forms bind validation errors via `aria-invalid="true"` and inline `<p role="alert">` messages (invalid domain format, blocked freemail/platform domain, invalid DKIM selector, raster-only file type/size limit ≤ 512 KB, empty custom role permissions, ownership transfer candidate validation). |
| **4.1.2 Name, Role, Value & 4.1.3 Status Messages** | AA | Supports | Conversation message threads use `role="log" aria-live="polite" aria-relevant="additions text"`; clipboard copies (embed snippet, DNS records, ownership confirmation URL), save/upload outcomes, and release approvals announce status via `role="status"` / accessible toast notifications; form validation errors use `role="alert"`; unread counts update launcher `aria-label`. |

---

## M6 Screen-by-Screen Conformance Notes

### 1. Founder Launch Checklist & Presets (`team-home/parts/get-started.tsx`)
- Wrapped in `<section aria-labelledby="team-home-start">` with keyboard-focusable step links (`focus-visible:ring-2`).
- Workspace mode preset switcher (`solo_founder` / `full`) uses `aria-pressed` and server-persisted setup state toggles are gated on `manageSettings` so read-only teammates do not encounter dead controls or silent 403 errors; dismiss icon button exposes a localized `aria-label`.

### 2. Verified Releases & Approval UI (`team-releases/`)
- Built inside `<PageFrame variant="app" landmark={false}>` with `<TeamStateView>` loading/empty/error states and `<PortalForm>` validation.
- Release status filters, hydrated release detail cards (linked tasks, public feedback posts, support tickets, pending requester count), and the **Approve & ship** confirmation flow are fully keyboard-operable and announce completion via accessible status messages.

### 3. Custom Roles, Invitations & Limited Collaborator Sharing
- **Roles settings (`roles.tsx`), Members table (`members-table.tsx`) & Invite modal (`invite-team-member-modal.tsx`):** Gated on `ac:*` capabilities; every permission checkbox, custom role name input, and member/invite role `<Select>` has programmatic labels; built-in roles display explicit text badges while reserved static roles (`owner`, `limited_collaborator`) are enforced server-side and excluded from custom-role creation.
- **Share task dialog (`share-task-dialog.tsx`) & "Shared with me" view (`shared.tsx`):** The task share modal traps focus, labels the member picker and share/revoke buttons explicitly, and surfaces loading/error states. The "Shared with me" view presents shared tasks, posts, tickets, and conversations in semantic linked lists with clear loading, error, and empty states.

### 4. Workspace Ownership Transfer (`workspace-general-page.tsx`, `transfer-ownership-row.tsx`)
- **Owner initiate flow:** Semantic `<Select>` for active non-owner candidates, structured read-only list of the owner's active user-scoped API keys, explicitly labeled opt-in **Revoke all my API keys on transfer** checkbox, copyable zero-SMTP confirmation deep link with polite status feedback, and keyboard-accessible Cancel control.
- **Nominated member confirmation banner:** Rendered outside owner-only conditional blocks so the nominee immediately reaches **Confirm** and **Decline** controls in normal tab order, including when arriving via `/dashboard/settings/workspace/general?workspaceId=<id>`.

### 5. White-Label Branding, Raster Launcher Icon & Email Sending Domains
- **White-label & launcher icon (`settings-branding-page.tsx`, `launcher-icon-row.tsx`):** Custom brand colors pass through contrast clamping before portal/widget rendering. The custom launcher icon control exposes a `36×36px` keyboard-accessible upload button (`aria-label`), enforces raster-only formats (`image/png`, `image/webp`, `image/jpeg`, `image/gif`, ≤ 512 KB, no SVG) with clear error feedback, renders preview `alt` text, and provides a labeled Remove button.
- **Email sending domains (`domains-section.tsx`, `domain-form.tsx`, `domain-rows.tsx`):** "Add sending domain" opens an accessible `<Dialog>` with `DialogTitle`, `DialogDescription`, `useId()`-linked `<FieldLabel>`s for domain and optional DKIM selector, `aria-invalid`, and `role="alert"` errors. Per-record ownership TXT, SPF, and DKIM rows show explicit text status badges, diagnostic remediation hints (`doubled-name`, `proxied`, `mismatch`), platform-sender fallback banners, and keyboard-accessible **Check now** / copy controls.

---

## Automated & Manual Verification

- **Unit & DOM checks:**
  - `packages/widget/__tests__/contrast.test.ts`
  - `packages/widget/__tests__/wcag.test.tsx`
  - `apps/web/src/quills/core/contrast.test.ts`
  - `apps/web/src/quills/pages/settings-conversations-widget/parts/launcher-icon-row.test.tsx`
  - `apps/web/src/quills/pages/settings-conversations-email/parts/domain-form.test.tsx`
  - `apps/web/src/quills/pages/settings-conversations-email/parts/domains-section.test.tsx`
  - `apps/web/src/quills/pages/settings-conversations-email/parts/domain-rows.test.tsx`
  - `apps/web/src/components/settings/workspace-general/workspace-general-page.test.tsx`
- **Keyboard & Screen Reader Walkthroughs:**
  - **Widget & Portal:** Open launcher → dismiss greeting via `Escape` → open widget → tab through Home/Messages/Help/Feedback → submit message → hear incoming reply announced via polite live region → close via `Escape` → verify focus restored to launcher button.
  - **Founder Onboarding & Verified Releases:** Tab through Launch Checklist steps → switch workspace preset → open Verified Releases → review hydrated linked items → confirm approval via keyboard → verify status announcement.
  - **White-Label & Sending Domains:** Trigger raster launcher icon upload via keyboard → open Add sending domain dialog → submit invalid domain to verify `role="alert"` → submit valid domain → copy ownership TXT and trigger Check now via keyboard → close via `Escape` and verify focus restoration.
  - **Roles, Sharing & Ownership Transfer:** Open Roles and Invite modal via keyboard → share a task with a `limited_collaborator` → navigate "Shared with me" and post a comment via keyboard → initiate Ownership Transfer, review API keys, copy confirmation link, and confirm as nominee via keyboard.
