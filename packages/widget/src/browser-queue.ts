import { createSDK } from "./core/sdk.js";
import type { ServerConfig } from "./core/config.js";
import { isWorkspaceRef } from "./core/options.js";
import { watchHistory } from "./core/tracker.js";

declare global {
  interface Window {
    Albus?: ((...args: unknown[]) => unknown) & { q?: IArguments[] };
    Quills?: ((...args: unknown[]) => unknown) & { q?: IArguments[] };
    Quackback?: ((...args: unknown[]) => unknown) & { q?: IArguments[] };
    __QUACKBACK_URL__?: string;
    __QUACKBACK_CONFIG__?: ServerConfig;
  }
}

const sdk = createSDK();
const w = window;
const doc = document;
let el = doc.currentScript as HTMLScriptElement | null;
if (!el) {
  for (const s of [
    "script[data-albus-workspace],script[data-quills-workspace]",
    'script[src*="/api/quills-public/"][src*="/widget/sdk.js"]',
    'script[data-workspace][src*="sdk.js"]',
    'script[src*="/widget/sdk.js"],script[src*="/widget/"][src*=".js"]',
  ]) {
    if ((el = doc.querySelector(s))) break;
  }
}
const parseHttp = (raw: string, rel: boolean): URL | null => {
  try {
    const u = rel ? new URL(raw, w.location.href) : new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
};
const src = el?.src ?? "";
const served =
  /^(https?:\/\/[^/]+(?:\/[^?#]*?)?)\/api\/quills-public\/([A-Za-z0-9_-]+)\/widget\/sdk\.js(?:[?#]|$)/.exec(
    src,
  ) ?? /^(https?:\/\/[^/]+)\/widget\/([A-Za-z0-9_-]+)\.js(?:[?#]|$)/.exec(src);
const ds = el?.dataset;
const rawUrl = (
  ds?.albusInstanceUrl ||
  ds?.quillsInstanceUrl ||
  ds?.instanceUrl ||
  ""
).trim();
const resolved = rawUrl ? parseHttp(rawUrl, rawUrl.startsWith("/")) : null;
const dataUrl = resolved
  ? `${resolved.origin}${resolved.pathname.replace(/\/+$/, "")}`
  : undefined;
const rawWs = (
  ds?.albusWorkspace ||
  ds?.quillsWorkspace ||
  ds?.workspace ||
  ""
).trim();
const dataWs = isWorkspaceRef(rawWs) ? rawWs : undefined;
const bakedUrl =
  w.__QUACKBACK_URL__ ??
  dataUrl ??
  served?.[1] ??
  (dataWs && src ? parseHttp(src, true)?.origin : undefined);
const bakedWs = dataWs ?? served?.[2];
const bakedBase =
  !served && !rawUrl && !rawWs && !w.__QUACKBACK_URL__
    ? /^(https?:\/\/[^/]+(?:\/[^?#]*?)?)\/sdk\.js(?:[?#]|$)/.exec(src)?.[1]
    : undefined;

const tokenUrl = ds?.tokenUrl?.trim() || "";
const attrTheme = ds?.theme;
const hostTheme = (): "auto" | "light" | "dark" => {
  const r = doc.documentElement;
  const t = r.getAttribute("data-theme");
  return t === "dark" || r.classList.contains("dark")
    ? "dark"
    : t === "light"
      ? "light"
      : "auto";
};

const cleanups: Array<() => void> = [];
function detach(): void {
  while (cleanups.length) cleanups.pop()?.();
}
function attach(): void {
  if (cleanups.length) return;
  if (attrTheme === "auto" && typeof MutationObserver !== "undefined") {
    let last = hostTheme();
    const obs = new MutationObserver(() => {
      const n = hostTheme();
      if (n !== last) sdk.dispatch("setTheme", (last = n));
    });
    obs.observe(doc.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    cleanups.push(() => obs.disconnect());
  }
  if (ds?.trackRoutes !== undefined && ds.trackRoutes !== "false") {
    const sync = () =>
      sdk.dispatch("setPageContext", { pathname: w.location.pathname });
    sync();
    cleanups.push(watchHistory(sync));
  }
  if (tokenUrl) {
    let retried = false;
    let active = true;
    const run = () => {
      void fetch(tokenUrl, { credentials: "same-origin", cache: "no-store" })
        .then((r) => (r.status === 204 || !r.ok ? null : r.json()))
        .then((d: { token?: unknown; ssoToken?: unknown } | null) => {
          const t = d?.token ?? d?.ssoToken;
          if (active && typeof t === "string" && t.trim())
            sdk.dispatch("identify", { ssoToken: t.trim() });
        })
        .catch(() => {});
    };
    const off = sdk.dispatch("on", "identify", (r: unknown) => {
      const m = r as { success?: boolean; anonymous?: boolean } | null;
      if (m?.success) retried = false;
      else if (m && !m.anonymous && !retried) {
        retried = true;
        run();
      }
    }) as (() => void) | undefined;
    cleanups.push(() => {
      active = false;
      off?.();
    });
    run();
  }
}

let bootSuppressed = false;
const queries = {
  isOpen: () => sdk.isOpen(),
  getUser: () => sdk.getUser(),
  isIdentified: () => sdk.isIdentified(),
  getState: () => sdk.getState(),
};

function dispatch(cmd: unknown, a?: unknown, b?: unknown): unknown {
  if (typeof cmd === "string" && cmd in queries)
    return queries[cmd as keyof typeof queries]();
  if (cmd === "destroy") {
    bootSuppressed = true;
    detach();
  }
  if (cmd === "init") {
    bootSuppressed = true;
    const o = a && typeof a === "object" ? (a as Record<string, unknown>) : {};
    const attrs: Record<string, unknown> = {};
    if (ds) {
      for (const k of [
        "placement",
        "mode",
        "initialView",
        "fallbackEmail",
        "preload",
      ] as const) {
        if (ds[k]) attrs[k] = ds[k];
      }
      if (ds.tracking === "true" || ds.tracking === "false")
        attrs.tracking = ds.tracking === "true";
      if (attrTheme === "light" || attrTheme === "dark")
        attrs.theme = attrTheme;
      else if (attrTheme === "auto") attrs.theme = hostTheme();
    }
    const opts =
      bakedUrl || bakedWs || bakedBase || ds
        ? {
            ...attrs,
            ...o,
            ...(tokenUrl &&
              !o.preload &&
              !attrs.preload && { preload: "idle" }),
            ...(!o.instanceUrl && bakedUrl && { instanceUrl: bakedUrl }),
            ...(!o.workspace && bakedWs && { workspace: bakedWs }),
            ...(!o.baseUrl && bakedBase && { baseUrl: bakedBase }),
          }
        : a;
    const res = sdk.dispatch("init", opts, b);
    attach();
    return res;
  }
  return sdk.dispatch(cmd as "init", a, b);
}

const legacy = w.Quackback !== undefined;
const queued: IArguments[] = [
  ...Array.from(w.Albus?.q ?? []),
  ...Array.from(w.Quills?.q ?? []),
  ...Array.from(w.Quackback?.q ?? []),
];
const live = Object.assign(
  (...args: unknown[]) => dispatch(args[0], args[1], args[2]),
  queries,
);
w.Albus = w.Quills = live;
if (legacy) w.Quackback = live;

for (const args of queued) {
  const a = args as unknown as unknown[];
  dispatch(a[0], a[1], a[2]);
}

if (bakedBase || (bakedUrl && (bakedWs || w.__QUACKBACK_URL__))) {
  setTimeout(() => {
    if (!bootSuppressed) dispatch("init", {});
  }, 0);
}
