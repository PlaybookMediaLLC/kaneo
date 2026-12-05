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
const err = (msg: string): SafeResult<never> => ({
  success: false,
  error: new Error(`Quills: ${msg}`),
});
const makeSchema = <T>(safeParse: (v: unknown) => SafeResult<T>) => ({
  safeParse,
  parse(v: unknown): T {
    const r = safeParse(v);
    if (!r.success) throw r.error;
    return r.data;
  },
});

const bad = (field: string): SafeResult<never> => err(`invalid ${field}`);

function parseScopeList(v: unknown, field: string): SafeResult<string[]> {
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) return bad(field);
  const out: string[] = [];
  for (const item of v) {
    if (!isStr(item)) return bad(field);
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 100) return bad(field);
    out.push(trimmed);
  }
  return ok(out);
}

const parseTheme = (v: unknown): SafeResult<ThemeOption> =>
  v === "auto" || v === "light" || v === "dark" ? ok(v) : bad("theme");

export const themeSchema = makeSchema(parseTheme);

function parseIdentity(v: unknown): SafeResult<RuntimeIdentity> {
  if (!isRec(v)) return bad("identity");
  if (isNonEmpty(v.ssoToken)) return ok({ ssoToken: v.ssoToken });
  if (v.anonymous === true) return ok({ anonymous: true });
  if (
    isNonEmpty(v.id) &&
    isNonEmpty(v.email) &&
    (v.name === undefined || isStr(v.name)) &&
    (v.avatarURL === undefined || isStr(v.avatarURL))
  ) {
    return ok({ ...v } as RuntimeIdentity);
  }
  return bad("identity");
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

const isSafeBaseUrl = (v: unknown): v is string =>
  isStr(v) && (isSafeHttpUrl(v) || (v.startsWith("/") && !v.startsWith("//")));

const isValidInstanceUrl = (v: unknown): v is string =>
  isStr(v) && isSafeHttpUrl(v);

const isValidWorkspace = (v: unknown): v is string =>
  isStr(v) && isWorkspaceRef(v);

function parseEndpoints(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): SafeResult<never> | null {
  if (v.instanceUrl !== undefined) {
    if (!isValidInstanceUrl(v.instanceUrl))
      return err("instanceUrl must be an http(s) URL");
    out.instanceUrl = v.instanceUrl;
  }
  if (v.workspace !== undefined) {
    if (!isValidWorkspace(v.workspace)) return bad("workspace");
    out.workspace = v.workspace;
  }
  if (v.baseUrl !== undefined) {
    if (!isSafeBaseUrl(v.baseUrl)) return bad("baseUrl");
    out.baseUrl = v.baseUrl;
  }
  if (out.baseUrl) return null;
  if (out.instanceUrl && out.workspace) return null;
  return bad(out.instanceUrl ? "workspace" : "instanceUrl");
}

function parseStringsAndScopes(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): SafeResult<never> | null {
  for (const key of ["defaultBoard", "locale", "launcherIconUrl"] as const) {
    if (v[key] === undefined) continue;
    if (!isStr(v[key])) return bad(key);
    out[key] = v[key];
  }
  for (const key of ["allowedBoards", "changelogCategories"] as const) {
    if (v[key] === undefined) continue;
    const r = parseScopeList(v[key], key);
    if (!r.success) return r;
    out[key] = r.data;
  }
  return null;
}

function parseEnumOptions(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): SafeResult<never> | null {
  for (const [key, allowed] of Object.entries(ENUMS)) {
    const val = v[key];
    if (val === undefined) continue;
    if (!isStr(val) || !allowed.includes(val)) return bad(key);
    (out as Record<string, unknown>)[key] = val;
  }
  return null;
}

function parseTabsOption(
  v: unknown,
): SafeResult<Partial<Record<WidgetTabKey, boolean>>> {
  if (!isRec(v)) return bad("tabs");
  const tabs: Partial<Record<WidgetTabKey, boolean>> = {};
  for (const key of WIDGET_TAB_KEYS) {
    if (v[key] === undefined) continue;
    if (typeof v[key] !== "boolean") return bad(`tabs.${key}`);
    tabs[key] = v[key];
  }
  return ok(tabs);
}

function parseLauncherOption(
  v: unknown,
): SafeResult<RuntimeInitOptions["launcher"]> {
  if (typeof v === "boolean") return ok(v);
  if (isRec(v) && isNonEmpty(v.selector)) return ok({ selector: v.selector });
  if (isRec(v) && isDomElement(v.element)) return ok({ element: v.element });
  return bad("launcher");
}

function parseDisplayOptions(
  v: Record<string, unknown>,
  out: RuntimeInitOptions,
): SafeResult<never> | null {
  const errRes = parseStringsAndScopes(v, out) ?? parseEnumOptions(v, out);
  if (errRes) return errRes;
  if (v.container !== undefined) {
    if (!isNonEmpty(v.container) && !isDomElement(v.container))
      return bad("container");
    out.container = v.container;
  }
  if (v.launcher !== undefined) {
    const r = parseLauncherOption(v.launcher);
    if (!r.success) return r;
    out.launcher = r.data;
  }
  if (v.tabs !== undefined) {
    const r = parseTabsOption(v.tabs);
    if (!r.success) return r;
    out.tabs = r.data;
  }
  if (v.theme !== undefined) {
    const r = parseTheme(v.theme);
    if (!r.success) return r;
    out.theme = r.data;
  }
  return null;
}

function parseInitOptions(v: unknown): SafeResult<RuntimeInitOptions> {
  if (!isRec(v)) return bad("init");
  const out: RuntimeInitOptions = {};
  const errRes = parseEndpoints(v, out) ?? parseDisplayOptions(v, out);
  if (errRes) return errRes;
  if (v.fallbackEmail !== undefined) {
    if (
      !isStr(v.fallbackEmail) ||
      v.fallbackEmail.length < 3 ||
      v.fallbackEmail.length > 320 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.fallbackEmail.trim())
    )
      return bad("fallbackEmail");
    out.fallbackEmail = v.fallbackEmail;
  }
  if (v.loadTimeoutMs !== undefined) {
    if (
      typeof v.loadTimeoutMs !== "number" ||
      !Number.isFinite(v.loadTimeoutMs) ||
      v.loadTimeoutMs < 250 ||
      v.loadTimeoutMs > 30000
    )
      return bad("loadTimeoutMs");
    out.loadTimeoutMs = v.loadTimeoutMs;
  }
  if (v.offset !== undefined) {
    if (!isRec(v.offset)) return bad("offset");
    const offset: { bottom?: number; side?: number } = {};
    for (const k of ["bottom", "side"] as const) {
      if (v.offset[k] !== undefined) {
        if (!isPx(v.offset[k])) return bad(`offset.${k}`);
        offset[k] = v.offset[k];
      }
    }
    out.offset = offset;
  }
  if (v.identity !== undefined) {
    const r = parseIdentity(v.identity);
    if (!r.success) return r;
    out.identity = r.data;
  }
  if (v.tracking !== undefined) {
    if (typeof v.tracking !== "boolean") return bad("tracking");
    out.tracking = v.tracking;
  }
  return ok(out);
}

export const initOptionsSchema = makeSchema(parseInitOptions);
