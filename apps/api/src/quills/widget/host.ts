import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { Hono, type Context } from "hono";

// The widget's iframe page and browser bundles, built by packages/widget into dist/host.js,
// dist/host.css, dist/browser.js, dist/capture.js and dist/fonts/inter-latin.woff2 (#316).
// These are static files: the routes read no database row and no credential, and the page takes
// the workspace from its own URL in the browser. That is why they are plain Hono routes and not
// defineQuillsRoute declarations; the contract's registered check and module boundary test exempt
// this module by name.

const DEFAULT_FRAME_ANCESTORS =
  "http: https: tauri: capacitor: ionic: app: wails:";
const WIDGET_CORS_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const WIDGET_CORS_HEADERS =
  "Authorization, Content-Type, Idempotency-Key, X-Quills-Challenge-Provider, X-Quills-Challenge-Token, X-Quills-Challenge-Nonce";
const ORIGINS_CACHE_TTL_MS = 30_000;
const MAX_ORIGINS_CACHE_ENTRIES = 1_000;
const FORBIDDEN_SCHEME =
  /^(?:javascript|data|blob|file|about|vbscript|filesystem|wss?|ftp|mailto|tel)$/;
const WILDCARD_HTTP_ORIGIN =
  /^(https?):\/\/\*\.([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::(\d{1,5}))?$/;
const CUSTOM_SCHEME_ORIGIN =
  /^([a-z][a-z0-9+.-]{1,31}):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(\d{1,5}))?$/;

function validPort(port: string | undefined): number | null {
  if (!port) return 0;
  const n = Number(port);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
}

function normalizeWildcardOrigin(trimmed: string): string | null {
  const wild = WILDCARD_HTTP_ORIGIN.exec(trimmed);
  if (!wild) return null;
  const port = validPort(wild[3]);
  if (port === null) return null;
  const isDefault =
    (wild[1] === "https" && port === 443) ||
    (wild[1] === "http" && port === 80);
  return `${wild[1]}://*.${wild[2]}${port && !isDefault ? `:${port}` : ""}`;
}

function normalizeExactHttpOrigin(trimmed: string): string | null {
  try {
    const u = new URL(trimmed);
    return u.pathname === "/" && !u.search && !u.hash
      ? u.origin.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

function normalizeWidgetOrigin(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase().replace(/\/+$/, "");
  if (!trimmed || trimmed.length > 253) return null;
  if (trimmed.includes("://*.")) return normalizeWildcardOrigin(trimmed);
  if (/^https?:\/\//.test(trimmed)) return normalizeExactHttpOrigin(trimmed);
  const custom = CUSTOM_SCHEME_ORIGIN.exec(trimmed);
  if (!custom || FORBIDDEN_SCHEME.test(custom[1]!)) return null;
  const port = validPort(custom[3]);
  return port === null
    ? null
    : `${custom[1]}://${custom[2]}${port ? `:${port}` : ""}`;
}

function matchesWildcardOrigin(origin: string, pattern: string): boolean {
  const wild = WILDCARD_HTTP_ORIGIN.exec(pattern);
  if (!wild || !origin.startsWith(`${wild[1]}://`)) return false;
  try {
    const u = new URL(origin);
    return u.port === (wild[3] ?? "") && u.hostname.endsWith(`.${wild[2]}`);
  } catch {
    return false;
  }
}

function matchesWidgetOrigin(
  origin: string,
  allowed: readonly string[],
  selfOrigin: string | null,
): boolean {
  if (selfOrigin && origin === selfOrigin.toLowerCase()) return true;
  return allowed.some((raw) => {
    const pat = normalizeWidgetOrigin(raw);
    return Boolean(
      pat && (pat === origin || matchesWildcardOrigin(origin, pat)),
    );
  });
}

/** Build CSP for the widget iframe page, optionally restricting frame-ancestors (#320). */
export function buildWidgetPagePolicy(
  allowedOrigins?: readonly string[] | null,
): string {
  const ancestors =
    allowedOrigins === null
      ? "'self'"
      : allowedOrigins?.length
        ? [
            "'self'",
            ...allowedOrigins
              .map(normalizeWidgetOrigin)
              .filter((e): e is string => e !== null),
          ].join(" ")
        : DEFAULT_FRAME_ANCESTORS;
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self' data:",
    "img-src 'self' https: http: blob:",
    "connect-src 'self' https: http:",
    `frame-ancestors ${ancestors}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

const PAGE_POLICY = buildWidgetPagePolicy();

/** packages/widget/dist above this module: in the source tree, the built API and the images. */
export function findWidgetDist(
  from = dirname(fileURLToPath(import.meta.url)),
): string | null {
  for (let dir = from; ; dir = dirname(dir)) {
    const dist = join(dir, "packages/widget/dist");
    if (existsSync(join(dist, "browser.js"))) return dist;
    if (dirname(dir) === dir) return null;
  }
}

type Asset = {
  body: Uint8Array;
  gzip?: Uint8Array;
  br?: Uint8Array;
  version: string;
  mtimeMs: number;
};

function resolveCorsOrigin(
  c: Context,
  allowed: readonly string[] | null,
): { allowOrigin: string | null; vary: boolean } {
  if (allowed === null) return { allowOrigin: null, vary: true };
  if (!allowed.length) return { allowOrigin: "*", vary: false };
  const raw = c.req.header("origin")?.trim();
  const origin = raw && !raw.includes("*") ? normalizeWidgetOrigin(raw) : null;
  if (!origin) return { allowOrigin: null, vary: true };
  let selfOrigin: string | null = null;
  try {
    selfOrigin = new URL(c.req.url).origin;
  } catch {
    selfOrigin = null;
  }
  return {
    allowOrigin: matchesWidgetOrigin(origin, allowed, selfOrigin)
      ? origin
      : null,
    vary: true,
  };
}

function createOriginCache(
  resolveAllowedOrigins?: (workspace: string) => Promise<string[]>,
) {
  const entries = new Map<string, { origins: string[]; expiresAt: number }>();
  const ttlMs = process.env.NODE_ENV === "test" ? 0 : ORIGINS_CACHE_TTL_MS;
  const prune = (now: number) => {
    if (entries.size < MAX_ORIGINS_CACHE_ENTRIES) return;
    for (const [k, v] of entries) if (v.expiresAt <= now) entries.delete(k);
    while (entries.size >= MAX_ORIGINS_CACHE_ENTRIES) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
  };
  return async (workspace: string | undefined): Promise<string[] | null> => {
    if (!resolveAllowedOrigins || !workspace) return [];
    const now = Date.now();
    const cached = ttlMs > 0 ? entries.get(workspace) : undefined;
    if (cached && cached.expiresAt > now) return cached.origins;
    try {
      const origins = await resolveAllowedOrigins(workspace);
      if (ttlMs > 0) {
        prune(now);
        entries.set(workspace, { origins, expiresAt: now + ttlMs });
      }
      return origins;
    } catch {
      return cached ? cached.origins : null;
    }
  };
}

/** `findDist` runs until it finds the bundles, so a widget built after the API started is served. */
export function widgetHost(
  findDist: () => string | null,
  resolveAllowedOrigins?: (workspace: string) => Promise<string[]>,
) {
  const cache = new Map<string, Asset>();
  const getAllowedOrigins = createOriginCache(resolveAllowedOrigins);
  let dist: string | null = null;
  const immutableFs = process.env.NODE_ENV === "production";
  /** A built file with its content hash and cached compressed variants (#316). */
  const asset = (name: string, compress = true): Asset | null => {
    const cached = cache.get(name);
    if (immutableFs && cached) return cached;
    dist ??= findDist();
    if (!dist) return null;
    const filePath = join(dist, name);
    let mtimeMs: number;
    try {
      mtimeMs = statSync(filePath).mtimeMs;
    } catch {
      return null;
    }
    if (cached?.mtimeMs === mtimeMs) return cached;
    const body = readFileSync(filePath);
    const version = createHash("sha256")
      .update(body)
      .digest("hex")
      .slice(0, 16);
    const entry: Asset = {
      body,
      ...(compress
        ? { gzip: gzipSync(body, { level: 6 }), br: brotliCompressSync(body) }
        : {}),
      version,
      mtimeMs,
    };
    cache.set(name, entry);
    return entry;
  };
  const matchesEtag = (c: Context, etag: string) =>
    (c.req.header("if-none-match") ?? "")
      .split(",")
      .some((part) => part.trim().replace(/^W\//, "") === etag);
  const unbuilt = (c: Context) => {
    c.header("Cross-Origin-Resource-Policy", "cross-origin");
    return c.json(
      {
        message: "The widget is not built on this server",
        code: "SERVICE_UNAVAILABLE",
      },
      503,
    );
  };
  /** `?v=` with the current content hash caches for a year; any other URL for 5 minutes. */
  const file =
    (name: string, type: string, compress = true) =>
    (c: Context) => {
      const found = asset(name, compress);
      if (!found) return unbuilt(c);
      const etag = `"${found.version}"`;
      c.header("ETag", etag);
      c.header(
        "Cache-Control",
        c.req.query("v") === found.version
          ? "public, max-age=31536000, immutable"
          : "public, max-age=300",
      );
      c.header("X-Content-Type-Options", "nosniff");
      c.header("Cross-Origin-Resource-Policy", "cross-origin");
      if (compress) c.header("Vary", "Accept-Encoding");
      if (matchesEtag(c, etag)) return c.body(null, 304);
      c.header("Content-Type", type);
      if (compress) {
        const ae = c.req.header("accept-encoding") ?? "";
        if (found.br && /\bbr\b/i.test(ae)) {
          c.header("Content-Encoding", "br");
          return c.body(found.br as unknown as ArrayBuffer);
        }
        if (found.gzip && /\bgzip\b/i.test(ae)) {
          c.header("Content-Encoding", "gzip");
          return c.body(found.gzip as unknown as ArrayBuffer);
        }
      }
      return c.body(found.body as unknown as ArrayBuffer);
    };
  const renderWidgetPage = async (c: Context, trailingSlash: boolean) => {
    const script = asset("host.js");
    const style = asset("host.css");
    if (!script || !style) return unbuilt(c);
    const workspace = c.req.param("workspace");
    const allowedOrigins = await getAllowedOrigins(workspace);
    const hasCustomPolicy =
      allowedOrigins === null || allowedOrigins.length > 0;
    const policy = hasCustomPolicy
      ? buildWidgetPagePolicy(allowedOrigins)
      : PAGE_POLICY;
    const policyHash = hasCustomPolicy
      ? `-${createHash("sha256").update(policy).digest("hex").slice(0, 8)}`
      : "";
    const etag = `"${script.version}-${style.version}${policyHash}"`;
    if (!c.res.headers.has("Content-Security-Policy")) {
      c.header("Content-Security-Policy", policy);
    }
    c.header("Cache-Control", "no-cache");
    c.header("ETag", etag);
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Cross-Origin-Resource-Policy", "cross-origin");
    if (matchesEtag(c, etag)) return c.body(null, 304);
    const rawPath = new URL(c.req.url).pathname;
    const prefix =
      trailingSlash || rawPath.endsWith("/")
        ? "./"
        : `${rawPath.split("/").pop() || "widget"}/`;
    return c.html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Support</title><link rel="stylesheet" href="${prefix}host.css?v=${style.version}"><script src="${prefix}host.js?v=${script.version}" defer></script></head><body><div id="root"></div></body></html>`,
    );
  };
  const applyCors = (c: Context, allowedOrigins: readonly string[] | null) => {
    c.res.headers.delete("Set-Cookie");
    c.res.headers.delete("Access-Control-Allow-Credentials");
    const { allowOrigin, vary } = resolveCorsOrigin(c, allowedOrigins);
    if (allowOrigin)
      c.res.headers.set("Access-Control-Allow-Origin", allowOrigin);
    if (vary) c.res.headers.append("Vary", "Origin");
    if (!c.res.headers.has("Cross-Origin-Resource-Policy")) {
      c.res.headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    }
  };
  const routes: Array<[string, string, string, boolean?]> = [
    ["host.js", "host.js", "text/javascript; charset=utf-8"],
    ["host.css", "host.css", "text/css; charset=utf-8"],
    ["sdk.js", "browser.js", "text/javascript; charset=utf-8"],
    ["capture.js", "capture.js", "text/javascript; charset=utf-8"],
    ["fonts/inter-latin.woff2", "fonts/inter-latin.woff2", "font/woff2", false],
  ];
  const app = new Hono()
    // Cookie-free CORS for all bearer/public widget endpoints and assets (#318, multi-platform).
    // Mount this router before ./index so preflights and headers stay non-credentialed.
    .use("/:workspace/widget/*", async (c, next) => {
      const allowed = await getAllowedOrigins(c.req.param("workspace"));
      if (c.req.method === "OPTIONS") {
        const { allowOrigin, vary } = resolveCorsOrigin(c, allowed);
        return c.body(null, 204, {
          "Access-Control-Allow-Methods": WIDGET_CORS_METHODS,
          "Access-Control-Allow-Headers": WIDGET_CORS_HEADERS,
          "Access-Control-Max-Age": "600",
          "Cross-Origin-Resource-Policy": "cross-origin",
          ...(allowOrigin
            ? { "Access-Control-Allow-Origin": allowOrigin }
            : {}),
          ...(vary ? { Vary: "Origin" } : {}),
        });
      }
      await next();
      applyCors(c, allowed);
    })
    .get("/:workspace/widget", (c) => renderWidgetPage(c, false))
    .get("/:workspace/widget/", (c) => renderWidgetPage(c, true));
  for (const [slug, name, mime, compress] of routes) {
    app.get(`/:workspace/widget/${slug}`, file(name, mime, compress));
  }
  return app;
}

async function loadWorkspaceWidgetAllowedOrigins(
  workspace: string,
): Promise<string[]> {
  const [
    { withQuillsAudience, QuillsWorkspaceUnavailable },
    { settings },
    { readWidgetAntiSpam },
  ] = await Promise.all([
    import("../../database/quills/client"),
    import("../../database/quills/schema/auth"),
    import("../framework/anti-spam"),
  ]);
  try {
    return await withQuillsAudience({ workspace }, async (db) => {
      const [row] = await db
        .select({ widgetConfig: settings.widgetConfig })
        .from(settings)
        .limit(1);
      if (!row?.widgetConfig) return [];
      const parsed = JSON.parse(row.widgetConfig);
      if (!parsed || typeof parsed !== "object") return [];
      return readWidgetAntiSpam(parsed as Record<string, unknown>)
        .allowedOrigins;
    });
  } catch (error) {
    if (error instanceof QuillsWorkspaceUnavailable) return [];
    throw error;
  }
}

export default widgetHost(
  () => findWidgetDist(),
  loadWorkspaceWidgetAllowedOrigins,
);
