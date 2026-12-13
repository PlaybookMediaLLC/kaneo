import { portalHref } from "../../core/portal-href";

interface Domain {
  kind: string;
  domain: string;
  active: boolean;
}

/** The public portal URL: the active custom portal domain, else the portal path on this origin. */
export function portalUrl(
  workspaceId: string,
  origin: string,
  domains: readonly Domain[] = [],
) {
  const custom = domains.find((item) => item.kind === "portal" && item.active);
  return custom
    ? `https://${custom.domain}`
    : new URL(portalHref(workspaceId), origin).href;
}

export type SiteArea = "feedback" | "roadmap" | "changelog";

/**
 * The portal areas that customers can open: the module is on, and the portal navigation
 * does not hide the area. An empty navigation is the default, which shows every area.
 */
export function siteLinks(
  base: string,
  modules: { feedback: boolean; changelog: boolean },
  nav: readonly { type: string; enabled: boolean }[] = [],
): { area: SiteArea; url: string }[] {
  const root = base.replace(/\/+$/, "");
  const areas: [SiteArea, boolean, string][] = [
    ["feedback", modules.feedback, root],
    ["roadmap", modules.feedback, `${root}/roadmap`],
    ["changelog", modules.changelog, `${root}/changelog`],
  ];
  return areas
    .filter(
      ([area, on]) =>
        on && nav.find((item) => item.type === area)?.enabled !== false,
    )
    .map(([area, , url]) => ({ area, url }));
}

export type Network = "x" | "linkedin" | "facebook" | "reddit";

/** The share URL of each network for the portal URL and a short text. */
export function socialLinks(
  url: string,
  text: string,
): Record<Network, string> {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    reddit: `https://www.reddit.com/submit?url=${u}&title=${t}`,
  };
}

function normalizeApiBase(apiBase: string): string {
  const trimmed = apiBase.trim().replace(/\/+$/, "");
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      const path = parsed.pathname.replace(/\/+$/, "");
      const withApi = path.endsWith("/api") ? path : `${path}/api`;
      return `${parsed.origin}${withApi}`;
    }
  } catch {
    // Fall through to safe stripped form for non-URL test strings.
  }
  const clean = trimmed.replace(/[\r\n\0]/g, "");
  return clean.endsWith("/api") ? clean : `${clean}/api`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

function sanitizeInline(value: string): string {
  return value.replace(/[\r\n\t`"'\\]/g, "").trim();
}

export type ServerSignerLanguage =
  | "node"
  | "cloudflare"
  | "go"
  | "python"
  | "ruby";

export type CspTarget = "nextjs" | "cloudflare" | "nginx" | "helmet";

export interface SnippetOption<T extends string> {
  id: T;
  label: string;
  code: string;
}

const NODE_SIGNER = [
  'import { createHmac } from "node:crypto";',
  "",
  'const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");',
  "",
  "export function signAlbusToken(",
  "  user: { id: string; email: string; name?: string | null; avatarUrl?: string | null },",
  "  secret: string,",
  ") {",
  "  const now = Math.floor(Date.now() / 1000);",
  '  const header = b64({ alg: "HS256", typ: "JWT" });',
  "  const payload = b64({",
  "    sub: user.id,",
  "    email: user.email,",
  "    ...(user.name ? { name: user.name } : {}),",
  "    ...(user.avatarUrl ? { avatarURL: user.avatarUrl } : {}),",
  "    iat: now,",
  "    exp: now + 600,",
  "  });",
  '  const unsigned = [header, payload].join(".");',
  '  const sig = createHmac("sha256", secret).update(unsigned).digest("base64url");',
  '  return [unsigned, sig].join(".");',
  "}",
].join("\n");

const EDGE_SIGNER = [
  "// Works in Cloudflare Workers, TanStack Start, Next.js Edge, Deno, and Bun",
  'import { createAlbusWebTokenHandler } from "@quills/widget/server";',
  "",
  "export const onRequestGet = createAlbusWebTokenHandler({",
  "  secret: process.env.QUILLS_WIDGET_SECRET,",
  "  getUser: async (request) => {",
  "    const session = await getSession(request);",
  "    if (!session?.user?.email) return null;",
  "    return { sub: session.user.id, email: session.user.email, name: session.user.name };",
  "  },",
  "});",
].join("\n");

const GO_SIGNER = [
  "package support",
  "",
  "import (",
  '	"crypto/hmac"',
  '	"crypto/sha256"',
  '	"encoding/base64"',
  '	"encoding/json"',
  '	"time"',
  ")",
  "",
  "func SignAlbusToken(userID, email, name, secret string) (string, error) {",
  "	now := time.Now().Unix()",
  '	hdr, _ := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})',
  '	claims := map[string]any{"sub": userID, "email": email, "iat": now, "exp": now + 600}',
  '	if name != "" { claims["name"] = name }',
  "	body, err := json.Marshal(claims)",
  '	if err != nil { return "", err }',
  '	unsigned := base64.RawURLEncoding.EncodeToString(hdr) + "." + base64.RawURLEncoding.EncodeToString(body)',
  "	mac := hmac.New(sha256.New, []byte(secret))",
  "	mac.Write([]byte(unsigned))",
  '	return unsigned + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil)), nil',
  "}",
].join("\n");

const PYTHON_SIGNER = [
  "import base64, hashlib, hmac, json, time",
  "",
  "def _b64(data: dict) -> str:",
  '    raw = json.dumps(data, separators=(",", ":")).encode()',
  '    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()',
  "",
  "def sign_albus_token(user_id: str, email: str, secret: str, name: str | None = None) -> str:",
  "    now = int(time.time())",
  '    claims = {"sub": user_id, "email": email, "iat": now, "exp": now + 600}',
  '    if name: claims["name"] = name',
  '    unsigned = f\'{_b64({"alg": "HS256", "typ": "JWT"})}.{_b64(claims)}\'',
  "    sig = hmac.new(secret.encode(), unsigned.encode(), hashlib.sha256).digest()",
  "    return f'{unsigned}.{base64.urlsafe_b64encode(sig).rstrip(b\"=\").decode()}'",
].join("\n");

const RUBY_SIGNER = [
  'require "base64"',
  'require "json"',
  'require "openssl"',
  "",
  "def sign_albus_token(user_id:, email:, secret:, name: nil)",
  "  now = Time.now.to_i",
  '  hdr = Base64.urlsafe_encode64({ alg: "HS256", typ: "JWT" }.to_json, padding: false)',
  "  claims = { sub: user_id, email: email, iat: now, exp: now + 600 }",
  "  claims[:name] = name if name",
  "  body = Base64.urlsafe_encode64(claims.to_json, padding: false)",
  '  unsigned = "#{hdr}.#{body}"',
  '  sig = Base64.urlsafe_encode64(OpenSSL::HMAC.digest("SHA256", secret, unsigned), padding: false)',
  '  "#{unsigned}.#{sig}"',
  "end",
].join("\n");

/** Multi-language zero-dependency HS256 JWT signers for `/widget/identify`. */
export function serverSignerSnippets(): SnippetOption<ServerSignerLanguage>[] {
  return [
    { id: "node", label: "Node.js", code: NODE_SIGNER },
    { id: "cloudflare", label: "Edge / Workers", code: EDGE_SIGNER },
    { id: "go", label: "Go", code: GO_SIGNER },
    { id: "python", label: "Python", code: PYTHON_SIGNER },
    { id: "ruby", label: "Ruby", code: RUBY_SIGNER },
  ];
}

/** One-click Content-Security-Policy snippets allowing the widget origin cleanly. */
export function cspSnippets(apiBase: string): SnippetOption<CspTarget>[] {
  const origin = normalizeApiBase(apiBase).replace(/\/api$/, "");
  const directives = [
    `script-src 'self' ${origin}`,
    `frame-src 'self' ${origin}`,
    `connect-src 'self' ${origin}`,
    `img-src 'self' data: blob: ${origin}`,
    "style-src 'self' 'unsafe-inline'",
  ];
  return [
    {
      id: "nextjs",
      label: "Next.js",
      code: [
        "// next.config.ts (headers)",
        "const csp = [",
        ...directives.map((d) => `  "${d}",`),
        '].join("; ");',
      ].join("\n"),
    },
    {
      id: "cloudflare",
      label: "Cloudflare _headers",
      code: ["/*", `  Content-Security-Policy: ${directives.join("; ")}`].join(
        "\n",
      ),
    },
    {
      id: "nginx",
      label: "Nginx",
      code: `add_header Content-Security-Policy "${directives.join("; ")}" always;`,
    },
    {
      id: "helmet",
      label: "Express / Helmet",
      code: [
        "app.use(helmet.contentSecurityPolicy({",
        "  directives: {",
        `    scriptSrc: ["'self'", ${JSON.stringify(origin)}],`,
        `    frameSrc: ["'self'", ${JSON.stringify(origin)}],`,
        `    connectSrc: ["'self'", ${JSON.stringify(origin)}],`,
        `    imgSrc: ["'self'", "data:", "blob:", ${JSON.stringify(origin)}],`,
        `    styleSrc: ["'self'", "'unsafe-inline'"],`,
        "  },",
        "}));",
      ].join("\n"),
    },
  ];
}

/** The script-tag embed of the widget (packages/widget/README.md), in three steps. */
export function widgetSnippets(apiBase: string, workspace: string) {
  const base = normalizeApiBase(apiBase);
  const origin = base.replace(/\/api$/, "");
  const encoded = encodeURIComponent(workspace);
  const sdk = `${base}/quills-public/${encoded}/widget/sdk.js`;
  const shortSdk = `${origin}/widget/${encoded}.js`;
  const signers = serverSignerSnippets();
  return {
    oneLine: [
      `<script`,
      `  src="${escapeHtmlAttr(shortSdk)}"`,
      `  data-token-url="/api/support/token"`,
      `  data-theme="auto"`,
      `  data-track-routes="true"`,
      `  async`,
      `></script>`,
    ].join("\n"),
    load: [
      "<script>window.Quills=window.Quills||function(){(window.Quills.q=window.Quills.q||[]).push(arguments)};</script>",
      `<script src="${escapeHtmlAttr(sdk)}" defer></script>`,
    ].join("\n"),
    start: [
      "<script>",
      '  Quills("init", { placement: "right" });',
      "</script>",
    ].join("\n"),
    identify: [
      "<script>",
      '  Quills("identify", { ssoToken: "TOKEN_FROM_YOUR_SERVER" });',
      "</script>",
    ].join("\n"),
    serverSign: signers[0]!.code,
    serverSigners: signers,
    csp: cspSnippets(apiBase),
    proxy: [
      "// next.config.ts (beforeFiles beats catch-all /api routes)",
      "async rewrites() {",
      "  return {",
      "    beforeFiles: [",
      "      {",
      '        source: "/api/quills-public/:path*",',
      `        destination: ${JSON.stringify(`${base}/quills-public/:path*`)},`,
      "      },",
      "    ],",
      "    afterFiles: [],",
      "    fallback: [],",
      "  };",
      "}",
    ].join("\n"),
  };
}

/**
 * Self-contained setup prompt for AI coding agents (Claude Code, Cursor, Codex, Antigravity).
 * Carries only the short-lived pairing code, never the signing secret.
 */
export function aiInstallPrompt(
  apiBase: string,
  workspace: string,
  code: string,
) {
  const base = normalizeApiBase(apiBase);
  const instanceOrigin = base.replace(/\/api$/, "");
  const encoded = encodeURIComponent(workspace);
  const safeWorkspace = sanitizeInline(workspace) || encoded;
  const publicBase = `${base}/quills-public/${encoded}/widget`;
  return [
    `Integrate the Albus support & feedback widget into this app for workspace ${JSON.stringify(safeWorkspace)}.`,
    "",
    "1. Redeem the short-lived install pairing code (works twice, expires in 15 minutes):",
    `   curl -fsS -X POST ${shellQuote(`${publicBase}/install-context`)} \\`,
    "     -H 'Content-Type: application/json' \\",
    `     -d ${shellQuote(JSON.stringify({ code }))}`,
    "   This enables the widget and returns JSON with `signingSecret`, `tabs`, `portalEnabled`,",
    "   `widgetSignIn`, `userAttributes`, and `manualSegments`.",
    "",
    "2. Store secrets safely (CRITICAL):",
    "   - Put `signingSecret` ONLY in a server-side env var `QUILLS_WIDGET_SECRET` (e.g. `.env.local`, gitignored).",
    `   - Put non-secret public settings in \`NEXT_PUBLIC_QUILLS_URL\` / \`VITE_QUILLS_URL\` (${JSON.stringify(instanceOrigin)}, origin without \`/api\`) and \`NEXT_PUBLIC_QUILLS_WORKSPACE\` / \`VITE_QUILLS_WORKSPACE\` (${JSON.stringify(safeWorkspace)}).`,
    "   - NEVER expose `QUILLS_WIDGET_SECRET` in client code, `NEXT_PUBLIC_*` / `VITE_*`, git commits, or logs.",
    "",
    "3. Add a server-side token route (e.g. `GET /api/support/token`):",
    "   - Read the current authenticated user from this app's existing session (return `204` if signed out).",
    "   - Sign an HS256 JWT with `QUILLS_WIDGET_SECRET` (using `node:crypto` HMAC-SHA256, zero extra deps):",
    "     - Required claims: `sub` (stable user ID), `email`, `iat`, `exp` (at most 1 hour after `iat`, e.g. `iat + 600`).",
    "     - Optional claims: `name`, `avatarURL`, `companies: [{ id, name, domain? }]` (`domain` is optional; omit if unavailable),",
    "       and ONLY `traits`/`segments` whose keys/slugs appeared in `userAttributes`/`manualSegments` from step 1.",
    "   - Return `Cache-Control: private, no-store` JSON `{ token }`.",
    "",
    "4. Detect the app's framework and mount the support agent cleanly:",
    "   - Next.js (App/Pages Router): install `@quills/widget`, use `createQuillsTokenRoute` + `createQuillsProxyRewrite` from `@quills/widget/next/server` (`beforeFiles` rewrite) and `<QuillsNextSupport />` from `@quills/widget/next` with `usePathname()` and `excludePaths` (e.g. `['/embed/*']`).",
    "   - Vite / React 18 & 19: install `@quills/widget`, add `quillsDevProxy` from `@quills/widget/vite` in `vite.config.ts`, and mount `<QuillsSupportAgent />` from `@quills/widget/react` (or `Quills.init({ mode: 'support', initialView: 'chat' })` for vanilla TS).",
    "   - Tauri v2 / Electron / Wails / Capacitor: mount `@quills/widget` + `attachTauriBridge` (`@quills/widget/tauri`) or `attachElectronBridge` (`@quills/widget/electron`) to open external links via OS opener and sync Dock badges; update `tauri.conf.json` CSP (`frame-src`, `connect-src`, `script-src`) and NEVER bundle `QUILLS_WIDGET_SECRET` into the desktop/mobile binary — fetch `ssoToken` from your authenticated remote backend.",
    "   - Swift (iOS 15+ / macOS 12+): add `QuillsKit` + `QuillsWidget` from SwiftPM (`https://github.com/PlaybookMediaLLC/quills-swift.git`) and present `.quillsSupportSheet(...)` (SwiftUI) or `QuillsWidgetViewController` / `QuillsWidgetNSViewController` with an async `identityToken` closure fetching from your backend.",
    "   - Vue/Nuxt (`@quills/widget/vue`), Svelte/SvelteKit (`@quills/widget/svelte`), Solid (`@quills/widget/solid`), Astro/Angular/HTMX/CMS (`@quills/widget/element` `<quills-support>` or zero-install script tag): load `" +
      `${publicBase}/sdk.js` +
      "` or the matching subpath.",
    "   - Sync theme (`setTheme`), locale (`setLocale`), analytics consent (`tracking`), and auth (`identify({ ssoToken })` / `logout()`; NEVER pass unsigned `{ id, email }`).",
    "   - If the app has a strict CSP, allow `style-src 'unsafe-inline'` for widget shell styles, `img-src data:` for screenshot capture, and the widget origin in `script-src`, `frame-src`, `connect-src` (not needed if using the same-origin proxy).",
    "",
    "5. Verify end-to-end before finishing:",
    `   - Confirm \`GET ${publicBase}/config.json\` returns \`"enabled": true\`.`,
    `   - Sign a sample token with your new server helper and \`POST ${publicBase}/verify-token\` with \`{"ssoToken":"..."}\` — confirm HTTP 200, \`valid: true\`, and \`warnings: []\` (read-only, creates no test user).`,
    "   - Run the app's typecheck/tests and verify the launcher renders and opens cleanly with zero console errors.",
  ].join("\n");
}
