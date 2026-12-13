// Zero-dependency runtime option validators for the host facade (#316).
// Keeps sdk.js well under the 15 KB gzipped budget without bundling Zod on the host page.

export const WIDGET_VIEWS = [
  "home",
  "new-post",
  "changelog",
  "help",
  "chat",
  "messages",
  "tickets",
  "notifications",
] as const;

export type WidgetViewName = (typeof WIDGET_VIEWS)[number];

export const WIDGET_TAB_KEYS = [
  "home",
  "messages",
  "help",
  "feedback",
  "updates",
] as const;

export type WidgetTabKey = (typeof WIDGET_TAB_KEYS)[number];
export type WidgetMode = "full" | "support";

const isDomElement = (v: unknown): v is Element =>
  typeof Element !== "undefined" && v instanceof Element;

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** A Kaneo workspace ID or slug: one URL path segment. */
export const isWorkspaceRef = (raw: string) =>
  /^[A-Za-z0-9_-]{1,200}$/.test(raw);

export type ThemeOption = "auto" | "light" | "dark";

export type RuntimeIdentity =
  | { ssoToken: string }
  | ({
      id: string;
      email: string;
      name?: string;
      avatarURL?: string;
    } & Record<string, unknown>)
  | { anonymous: true };

export interface RuntimeInitOptions {
  instanceUrl?: string;
  workspace?: string;
  placement?: "left" | "right";
  defaultBoard?: string;
  allowedBoards?: string[];
  changelogCategories?: string[];
  container?: string | Element;
  launcher?: boolean | { selector: string } | { element: Element };
  mode?: WidgetMode;
  initialView?: WidgetViewName;
  tabs?: Partial<Record<WidgetTabKey, boolean>>;
  theme?: ThemeOption;
  announcements?: "whisper" | "full" | "none";
  pageUrl?: "path" | "origin" | "none";
  preload?: "interaction" | "idle";
  offset?: { bottom?: number; side?: number };
  locale?: string;
  identity?: RuntimeIdentity;
  tracking?: boolean;
  /** Custom widget domain or reverse-proxy base URL (e.g. "https://support.acme.com/widget" or "/support-widget") (#318). */
  baseUrl?: string;
  /** Optional support email for graceful fallback link when the widget fails to load (#318). */
  fallbackEmail?: string;
  /** Milliseconds to wait for the widget iframe before triggering fallback/onLoadError (default 3000) (#318). */
  loadTimeoutMs?: number;
  /** Optional custom raster icon URL for the launcher button before server config loads (#95). */
  launcherIconUrl?: string;
}

type SafeResult<T> =
  | { success: true; data: T }
  | { success: false; error: Error };

export const isRec = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export const isStr = (v: unknown): v is string => typeof v === "string";
const isNonEmpty = (v: unknown): v is string => isStr(v) && v.length > 0;
const isPx = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 400;
const ok = <T>(data: T): SafeResult<T> => ({ success: true, data });
function fail(msg: string): never {
  throw new Error(`Quills: ${msg}`);
}
function bad(field: string): never {
  fail(`invalid ${field}`);
}
const makeSchema = <T>(parse: (v: unknown) => T) => ({
  parse,
  safeParse(v: unknown): SafeResult<T> {
    try {
      return ok(parse(v));
    } catch (error) {
      return { success: false, error: error as Error };
    }
  },
});

function parseScopeList(v: unknown, field: string): string[] {
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) bad(field);
  return v.map((item) => {
    const trimmed = isStr(item) ? item.trim() : "";
    if (!trimmed || trimmed.length > 100) bad(field);
    return trimmed;
  });
}

const parseTheme = (v: unknown): ThemeOption =>
  v === "auto" || v === "light" || v === "dark" ? v : bad("theme");

export const themeSchema = makeSchema(parseTheme);

function parseIdentity(v: unknown): RuntimeIdentity {
  if (!isRec(v)) bad("identity");
  if (isNonEmpty(v.ssoToken)) return { ssoToken: v.ssoToken };
  if (v.anonymous === true) return { anonymous: true };
  if (
    isNonEmpty(v.id) &&
    isNonEmpty(v.email) &&
    (v.name === undefined || isStr(v.name)) &&
    (v.avatarURL === undefined || isStr(v.avatarURL))
  ) {
    return { ...v } as RuntimeIdentity;
  }
  bad("identity");
}

export const identitySchema = makeSchema(parseIdentity);

const ENUMS: Record<string, readonly string[]> = {
  placement: ["left", "right"],
  announcements: ["whisper", "full", "none"],
  pageUrl: ["path", "origin", "none"],
  preload: ["interaction", "idle"],
  mode: ["full", "support"],
  initialView: WIDGET_VIEWS,
};

const ENDPOINT_CHECKS: ReadonlyArray<
  readonly [keyof RuntimeInitOptions, (v: unknown) => boolean, string?]
> = [
  [
    "instanceUrl",
    (v) => isStr(v) && isSafeHttpUrl(v),
    "instanceUrl must be an http(s) URL",
  ],
  ["workspace", (v) => isStr(v) && isWorkspaceRef(v)],
  [
    "baseUrl",
    (v) =>
      isStr(v) &&
      (isSafeHttpUrl(v) || (v.startsWith("/") && !v.startsWith("//"))),
  ],
];

function parseEndpoints(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): void {
  for (const [k, valid, msg] of ENDPOINT_CHECKS) {
    if (v[k] === undefined) continue;
    if (!valid(v[k])) {
      if (msg) fail(msg);
      bad(k);
    }
    (out as Record<string, unknown>)[k] = v[k];
  }
  if (!out.baseUrl && !(out.instanceUrl && out.workspace)) {
    bad(out.instanceUrl ? "workspace" : "instanceUrl");
  }
}

function parseLauncher(v: unknown): RuntimeInitOptions["launcher"] {
  if (typeof v === "boolean") return v;
  if (isRec(v) && isNonEmpty(v.selector)) return { selector: v.selector };
  if (isRec(v) && isDomElement(v.element)) return { element: v.element };
  bad("launcher");
}

function parseTabs(v: unknown): Partial<Record<WidgetTabKey, boolean>> {
  if (!isRec(v)) bad("tabs");
  const tabs: Partial<Record<WidgetTabKey, boolean>> = {};
  for (const k of WIDGET_TAB_KEYS) {
    if (v[k] === undefined) continue;
    if (typeof v[k] !== "boolean") bad(`tabs.${k}`);
    tabs[k] = v[k];
  }
  return tabs;
}

function parseEnumsAndScopes(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): void {
  for (const k of ["defaultBoard", "locale", "launcherIconUrl"] as const) {
    if (v[k] === undefined) continue;
    if (!isStr(v[k])) bad(k);
    out[k] = v[k];
  }
  for (const k of ["allowedBoards", "changelogCategories"] as const) {
    if (v[k] !== undefined) out[k] = parseScopeList(v[k], k);
  }
  for (const [k, allowed] of Object.entries(ENUMS)) {
    const val = v[k];
    if (val === undefined) continue;
    if (!isStr(val) || !allowed.includes(val)) bad(k);
    (out as Record<string, unknown>)[k] = val;
  }
}

function parseDisplay(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): void {
  parseEnumsAndScopes(v, out);
  if (v.container !== undefined) {
    if (!isNonEmpty(v.container) && !isDomElement(v.container))
      bad("container");
    out.container = v.container;
  }
  if (v.launcher !== undefined) out.launcher = parseLauncher(v.launcher);
  if (v.tabs !== undefined) out.tabs = parseTabs(v.tabs);
  if (v.theme !== undefined) out.theme = parseTheme(v.theme);
}

function parseInitOptions(v: unknown): RuntimeInitOptions {
  if (!isRec(v)) bad("init");
  const out: RuntimeInitOptions = {};
  parseEndpoints(v, out);
  parseDisplay(v, out);
  if (v.fallbackEmail !== undefined) {
    if (
      !isStr(v.fallbackEmail) ||
      v.fallbackEmail.length < 3 ||
      v.fallbackEmail.length > 320 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.fallbackEmail.trim())
    )
      bad("fallbackEmail");
    out.fallbackEmail = v.fallbackEmail;
  }
  if (v.loadTimeoutMs !== undefined) {
    if (
      typeof v.loadTimeoutMs !== "number" ||
      !Number.isFinite(v.loadTimeoutMs) ||
      v.loadTimeoutMs < 250 ||
      v.loadTimeoutMs > 30000
    )
      bad("loadTimeoutMs");
    out.loadTimeoutMs = v.loadTimeoutMs;
  }
  if (v.offset !== undefined) {
    if (!isRec(v.offset)) bad("offset");
    const offset: { bottom?: number; side?: number } = {};
    for (const k of ["bottom", "side"] as const) {
      if (v.offset[k] !== undefined) {
        if (!isPx(v.offset[k])) bad(`offset.${k}`);
        offset[k] = v.offset[k];
      }
    }
    out.offset = offset;
  }
  if (v.identity !== undefined) out.identity = parseIdentity(v.identity);
  if (v.tracking !== undefined) {
    if (typeof v.tracking !== "boolean") bad("tracking");
    out.tracking = v.tracking;
  }
  return out;
}

export const initOptionsSchema = makeSchema(parseInitOptions);
