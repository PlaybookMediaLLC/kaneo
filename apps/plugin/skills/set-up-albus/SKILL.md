---
name: set-up-albus
description: Install the Albus widget in this app and connect it to the app's signed-in users using server-signed identity tokens. Use when asked to add Albus, a feedback board, feature requests, a roadmap, a changelog, a help center, or an in-app support widget.
---

# Set up Albus in this app

Albus gives an app one embeddable widget for feedback, a roadmap, changelog updates, a help center, and support chat. This skill installs the widget, wires server-signed identity for authenticated users, and adds entry points from the app's own menus.

Read the target app before changing anything. Find where the root layout lives, how the current signed-in user is loaded on the server and client, where public and server-only environment variables are configured, and where the account or help menu lives.

## 1. Gather workspace configuration

The widget needs:

1. **Instance URL** — `https://app.usealbus.app` for Albus Cloud, or the team's self-hosted Albus URL (for example `https://support.example.com`).
2. **Workspace ID or slug** — copied from the workspace URL or settings.
3. **Optional product slug** — only if the workspace configures multiple support products under `Settings -> Branding -> Support products`.
4. **Widget signing secret (server-only)** — copied from `Settings -> Login` (or `Settings -> Widget`) in Albus, needed to identify signed-in users.

Ask the person for their instance URL and workspace slug if not already known. If the app stores configuration in environment variables, put the public values in public env vars (for example `NEXT_PUBLIC_ALBUS_INSTANCE_URL` and `NEXT_PUBLIC_ALBUS_WORKSPACE`) and put the signing secret in a **server-only** env var (for example `ALBUS_WIDGET_SECRET`), and document them in `.env.example`.

Never expose the widget signing secret to browser code or `NEXT_PUBLIC_*` / `VITE_*` variables.

## 2. Install the widget

Choose the method that matches the app's stack.

### Option A: 1-tag declarative drop-in (any framework or plain HTML)

Add this snippet to the root HTML layout. The 1-line inline stub queues calls made before `YOUR_WORKSPACE_SLUG.js` finishes loading (omit the inline stub if the app's CSP disallows inline scripts and guard calls with `window.Albus?.(...)`):

```html
<script>
  window.Albus =
    window.Albus ||
    function () {
      (window.Albus.q = window.Albus.q || []).push(arguments);
    };
</script>
<script
  src="https://app.usealbus.app/widget/YOUR_WORKSPACE_SLUG.js"
  data-token-url="/api/support/token"
  data-theme="auto"
  data-track-routes="true"
  async
></script>
```

- `data-token-url` fetches `{ token }` with `credentials: "same-origin"`, treats `204`/`401` as anonymous, preloads on idle, and refreshes expiring tokens automatically.
- `data-theme="auto"` follows `html.dark` / `data-theme`.
- `data-track-routes="true"` reports SPA navigation automatically.
- With the script tag, `window.Albus` (and alias `window.Quills`) is a **command function**: invoke commands as `window.Albus("open", { view: "new-post" })` or `window.Albus("logout")`, and read state with `window.Albus.getState()` / `window.Albus.getUser()`.

### Option B: React / TypeScript app (recommended for React)

Install `@playbookmedia/widget`:

```bash
npm install @playbookmedia/widget
```

Initialize it once in the root client layout or authenticated shell using `useAlbusInit`:

```tsx
import { useAlbusInit } from "@playbookmedia/widget/react";

function AlbusWidget({ ssoToken }: { ssoToken?: string }) {
  useAlbusInit({
    instanceUrl: process.env.NEXT_PUBLIC_ALBUS_INSTANCE_URL!,
    workspace: process.env.NEXT_PUBLIC_ALBUS_WORKSPACE!,
    // Optional: include `product: "your-product-slug"` for multi-product workspaces
    identity: ssoToken ? { ssoToken } : undefined,
  });

  return null;
}
```

Use one `useAlbusInit` owner per page. When `identity` becomes `undefined`, the SDK switches to anonymous mode.

### Option C: Vanilla JS / Vue / Svelte / Solid (npm SDK)

```ts
import { Albus } from "@playbookmedia/widget";

Albus.init({
  instanceUrl: "https://app.usealbus.app",
  workspace: "YOUR_WORKSPACE_SLUG",
});
```

## 3. Identify signed-in users (server-signed JWT required)

Albus accepts **signed identity tokens only**. Unsigned objects such as `{ id, email }` are rejected by the API and leave the visitor anonymous.

For Next.js App Router, use `createAlbusTokenRoute` from `@playbookmedia/widget/next/server`. For generic Web Fetch runtimes (Cloudflare Workers, Hono, Remix, SvelteKit), use `createAlbusWebTokenHandler` from `@playbookmedia/widget/server`:

```ts
// app/api/support/token/route.ts (Next.js App Router)
import { createAlbusTokenRoute } from "@playbookmedia/widget/next/server";

export const GET = createAlbusTokenRoute({
  secret: process.env.ALBUS_WIDGET_SECRET,
  getUser: async (request) => {
    const session = await getSession(request);
    if (!session?.user?.email) return null;
    return {
      sub: session.user.id,
      email: session.user.email,
      name: session.user.name,
      avatarURL: session.user.image,
      // Optional for B2B apps:
      // companies: [{ id: company.id, name: company.name, domain: company.domain }],
    };
  },
});
```

For custom or non-Node backends, sign an HS256 JWT on the server with `ALBUS_WIDGET_SECRET` and return it with `Cache-Control: private, no-store` and `Vary: Cookie, Authorization`:

```ts
import { createHmac } from "node:crypto";

const toBase64Url = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

export function signAlbusWidgetToken(
  user: {
    id: string;
    email: string;
    name?: string | null;
    avatarURL?: string | null;
    company?: { id: string; name: string; domain?: string } | null;
  },
  secret: string,
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    sub: user.id,
    email: user.email,
    iat: now,
    exp: now + 600, // At most 1 hour after iat
  };
  if (user.name) payload.name = user.name;
  if (user.avatarURL) payload.avatarURL = user.avatarURL;
  if (user.company) payload.companies = [user.company];

  const unsigned = `${toBase64Url({ alg: "HS256", typ: "JWT" })}.${toBase64Url(payload)}`;
  const signature = createHmac("sha256", secret)
    .update(unsigned)
    .digest("base64url");
  return `${unsigned}.${signature}`;
}
```

Rules to enforce:
- `sub` is required and must be the user's stable database ID, never an email or display name.
- `email` and `exp` are required (`exp` must be at most 3600 seconds after `iat`).
- For B2B apps, pass `companies: [{ id, name, domain }]` (the first company is linked to the customer).
- Never accept `sub`, `email`, or `companies` from the browser to sign — always derive them from the server's authenticated session.
- Always call logout on sign-out so shared devices clear conversation state cleanly:
  - **npm SDK (Options B & C):** `Albus.identify({ ssoToken })` and `Albus.logout()`
  - **Script tag (Option A):** `window.Albus?.("identify", { ssoToken })` (or `data-token-url`) and `window.Albus?.("logout")`

## 4. Add links from the app's own menus

Users open the widget far more often from an existing menu item than from a floating launcher alone. Ask which entry points the team wants, then wire them into the account, sidebar, or help menu matching the app's existing style.

### With the npm SDK (Options B & C)

```ts
// "Give feedback" (pre-opens the feedback composer)
Albus.open({ view: "new-post" });

// "What's new" / changelog
Albus.open({ view: "changelog" });

// "Help center"
Albus.open({ view: "help" });

// "Contact support" / messages
Albus.open({ view: "messages" });

// "My tickets"
Albus.open({ view: "tickets" });
```

To hide the default floating corner launcher and open only from menu items:

```ts
Albus.init({
  instanceUrl: "https://app.usealbus.app",
  workspace: "YOUR_WORKSPACE_SLUG",
  launcher: false,
});
```

### With the `<script>` tag (Option A)

Call `window.Albus` as a function (do not call `window.Albus.open`):

```js
// "Give feedback"
window.Albus?.("open", { view: "new-post" });

// "What's new" / changelog
window.Albus?.("open", { view: "changelog" });

// "Help center"
window.Albus?.("open", { view: "help" });

// "Contact support" / messages
window.Albus?.("open", { view: "messages" });

// "My tickets"
window.Albus?.("open", { view: "tickets" });
```

To hide the floating launcher with the script tag, call `window.Albus?.("hideLauncher")` or pass `launcher: false` via `window.Albus?.("init", { launcher: false })`.

## 5. Check it works

Run the app and load a page:

1. The floating launcher appears in the bottom-right corner, unless hidden in step 4.
2. Clicking the launcher or each added menu item opens the expected widget view (feedback, changelog, help, or messages).
3. Signed in as a test user, `Albus.getState().identified` (or `window.Albus.getState().identified`) is `true` and `getUser()` returns the signed-in user.
4. Signing out revokes the session (`Albus.logout()` or `window.Albus?.("logout")`) and clears identified visitor state.
5. The browser console shows no `IDENTIFY_FAILED`, `INVALID_OPTIONS`, or `WIDGET_DISABLED` errors, and no signing secret appears in client bundles or network responses.

Tell the person which files were changed, which environment variables need to be set, and which menu items now open the widget.

## More

- Widget documentation: https://docs.usealbus.app/quills/widget
- MCP documentation: https://docs.usealbus.app/core/integrations/mcp

This plugin also connects the Albus MCP server. Once signed in with `/mcp`, its tools can manage support conversations, help center articles, feedback posts, roadmaps, changelogs, customers, companies, and project tasks.
