import { brandText } from "@kaneo/branding";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type DetectedFramework =
  | "nextjs"
  | "tanstack-start"
  | "vite"
  | "astro"
  | "sveltekit"
  | "nuxt"
  | "go"
  | "python"
  | "html";

function readPackageDeps(cwd: string): Record<string, string> {
  const pkgPath = join(cwd, "package.json");
  if (!existsSync(pkgPath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return { ...parsed.dependencies, ...parsed.devDependencies };
  } catch {
    return {};
  }
}

/** Auto-detects the host app framework in `cwd` from standard manifest files. */
export function detectFramework(cwd: string): DetectedFramework {
  const deps = readPackageDeps(cwd);
  if ("next" in deps) return "nextjs";
  if ("@tanstack/react-start" in deps || "@tanstack/start" in deps) {
    return "tanstack-start";
  }
  if ("astro" in deps) return "astro";
  if ("@sveltejs/kit" in deps) return "sveltekit";
  if ("nuxt" in deps) return "nuxt";
  if ("vite" in deps) return "vite";
  if (existsSync(join(cwd, "go.mod"))) return "go";
  if (
    existsSync(join(cwd, "pyproject.toml")) ||
    existsSync(join(cwd, "requirements.txt"))
  ) {
    return "python";
  }
  return "html";
}

function base64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** Zero-dependency HS256 JWT signer for `/widget/verify-token` dry-run checks. */
export function signWidgetJwt(
  claims: { sub: string; email: string; name?: string },
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = base64Url({ alg: "HS256", typ: "JWT" });
  const payload = base64Url({
    sub: claims.sub,
    email: claims.email,
    ...(claims.name ? { name: claims.name } : {}),
    iat: nowSeconds,
    exp: nowSeconds + 300,
  });
  const unsigned = `${header}.${payload}`;
  const sig = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return `${unsigned}.${sig}`;
}

/** Upserts `KEY=value` entries into a `.env.local` file without clobbering unrelated lines. */
export function upsertEnvFile(
  filePath: string,
  entries: Record<string, string>,
): { updatedKeys: string[] } {
  const existing = existsSync(filePath)
    ? readFileSync(filePath, "utf8").split(/\r?\n/)
    : [];
  const remaining = new Map(Object.entries(entries));
  const nextLines = existing.map((line) => {
    const match = /^([A-Z0-9_]+)=/.exec(line);
    if (match && remaining.has(match[1]!)) {
      const key = match[1]!;
      const value = remaining.get(key)!;
      remaining.delete(key);
      return `${key}=${value}`;
    }
    return line;
  });
  if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== "") {
    nextLines.push("");
  }
  for (const [key, value] of remaining.entries()) {
    nextLines.push(`${key}=${value}`);
  }
  writeFileSync(filePath, `${nextLines.join("\n").replace(/\n*$/, "")}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  return { updatedKeys: Object.keys(entries) };
}

export function envPrefixForFramework(framework: DetectedFramework): string {
  if (framework === "nextjs") return "NEXT_PUBLIC_";
  if (framework === "vite" || framework === "tanstack-start") return "VITE_";
  return "";
}

/** Returns concise copy-pasteable 1-tag embed & CSP instructions for the detected stack. */
export function buildEmbedGuide(
  framework: DetectedFramework,
  instanceOrigin: string,
  workspace: string,
): { scriptTag: string; cspLine: string; frameworkHint: string } {
  const origin = instanceOrigin.replace(/\/+$/, "");
  const encoded = encodeURIComponent(workspace);
  const scriptTag = [
    `<script`,
    `  src="${origin}/widget/${encoded}.js"`,
    `  data-token-url="/api/support/token"`,
    `  data-theme="auto"`,
    `  data-track-routes="true"`,
    `  async`,
    `></script>`,
  ].join("\n");
  const cspLine = `script-src 'self' ${origin}; frame-src 'self' ${origin}; connect-src 'self' ${origin}; img-src 'self' data: blob: ${origin}; style-src 'self' 'unsafe-inline'`;
  const hints: Record<DetectedFramework, string> = {
    nextjs:
      "Add GET /api/support/token/route.ts using createAlbusTokenRoute from @quills/widget/next/server (or node:crypto), then paste the <script> tag in app/layout.tsx or mount <AlbusNextSupport />.",
    "tanstack-start":
      "Add a server route returning { token } signed with QUILLS_WIDGET_SECRET, then add the <script> tag to __root.tsx.",
    vite: "Add the <script> tag to index.html or mount <AlbusSupportAgent /> from @quills/widget/react.",
    astro: "Paste the <script> tag into your base Layout.astro <head>.",
    sveltekit:
      "Paste the <script> tag into src/app.html or use @quills/widget/svelte.",
    nuxt: "Add the <script> tag via app.head.script in nuxt.config.ts or use @quills/widget/vue.",
    go: "Sign HS256 JWTs with crypto/hmac + sha256 in your GET /api/support/token handler and include the <script> tag in your HTML layout.",
    python:
      "Sign HS256 JWTs with hmac + hashlib.sha256 in your /api/support/token route and include the <script> tag in your base template.",
    html: "Paste the <script> tag before </body>. Omit data-token-url for anonymous mode.",
  };
  return { scriptTag, cspLine, frameworkHint: brandText(hints[framework]) };
}

function parseCspDirectives(cspHeader: string): Map<string, string> {
  const directives = new Map<string, string>();
  for (const part of cspHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const space = trimmed.indexOf(" ");
    const name = (
      space === -1 ? trimmed : trimmed.slice(0, space)
    ).toLowerCase();
    const value = space === -1 ? "" : trimmed.slice(space + 1).toLowerCase();
    directives.set(name, value);
  }
  return directives;
}

/** Validates whether a site's Content-Security-Policy header allows the Albus origin. */
export function checkCspHeader(
  cspHeader: string | null,
  instanceOrigin: string,
): { ok: boolean; missing: string[] } {
  if (!cspHeader || !cspHeader.trim()) return { ok: true, missing: [] };
  const origin = instanceOrigin.replace(/\/+$/, "").toLowerCase();
  const directives = parseCspDirectives(cspHeader);
  const fallback = directives.get("default-src") ?? "";
  const missing = ["script-src", "frame-src", "connect-src"].filter((dir) => {
    const val = directives.get(dir) ?? fallback;
    if (!val) return false;
    return (
      !val.includes(origin) && !val.includes("https:") && !val.includes("*")
    );
  });
  return { ok: missing.length === 0, missing };
}
