import { SDK_VERSION } from "../version.js";
import { isRec } from "./options.js";

declare const process: { env: { QUILLS_BROWSER_IIFE?: string } };

export interface ServerConfig {
  theme?: {
    lightPrimary?: string | null;
    lightPrimaryForeground?: string | null;
    darkPrimary?: string | null;
    darkPrimaryForeground?: string | null;
    themeMode?: "light" | "dark" | "user";
  };
  tabs?: {
    feedback?: boolean;
    changelog?: boolean;
    help?: boolean;
    chat?: boolean;
    messenger?: boolean;
    tickets?: boolean;
    home?: boolean;
  };
  imageUploadsInWidget?: boolean;
  hmacRequired?: boolean;
  visitorAnalytics?: boolean;
  visitorDeviceTracking?: boolean;
  launcherGreeting?: string | null;
  launcherLabel?: string | null;
  launcherIconUrl?: string | null;
  brandName?: string | null;
  logoUrl?: string | null;
  showPoweredBy?: boolean;
  position?: "left" | "right";
}

function copyChecked(
  src: Record<string, unknown>,
  dst: Record<string, unknown>,
  keys: readonly string[],
  check: (v: unknown) => boolean,
): boolean {
  for (const k of keys) {
    const v = src[k];
    if (v === undefined) continue;
    if (!check(v)) return false;
    dst[k] = v;
  }
  return true;
}
const isBool = (v: unknown) => typeof v === "boolean";
const isNullStr = (v: unknown) => v === null || typeof v === "string";

const IIFE = process.env.QUILLS_BROWSER_IIFE === "true";
const THEME_KEYS =
  "lightPrimary lightPrimaryForeground darkPrimary darkPrimaryForeground".split(
    " ",
  );
const STR_KEYS = (
  IIFE
    ? "launcherGreeting launcherLabel launcherIconUrl"
    : "launcherGreeting launcherLabel launcherIconUrl brandName logoUrl"
).split(" ");

/** Unknown config fields are ignored; malformed known fields fail closed. */
export const serverConfigSchema = {
  safeParse(
    raw: unknown,
  ): { success: true; data: ServerConfig } | { success: false } {
    const fail = { success: false as const };
    if (!isRec(raw)) return fail;
    const out: ServerConfig = {};
    if (raw.theme !== undefined) {
      const t: NonNullable<ServerConfig["theme"]> = {};
      if (
        !isRec(raw.theme) ||
        !copyChecked(raw.theme, t, THEME_KEYS, isNullStr) ||
        (raw.theme.themeMode !== undefined &&
          !["light", "dark", "user"].includes(raw.theme.themeMode as string))
      )
        return fail;
      if (raw.theme.themeMode !== undefined)
        t.themeMode = raw.theme.themeMode as "light" | "dark" | "user";
      out.theme = t;
    }
    if (!IIFE && raw.tabs !== undefined) {
      const tabs: NonNullable<ServerConfig["tabs"]> = {};
      if (
        !isRec(raw.tabs) ||
        !copyChecked(
          raw.tabs,
          tabs,
          "feedback changelog help chat messenger tickets home".split(" "),
          isBool,
        )
      )
        return fail;
      out.tabs = tabs;
    }
    if (
      (!IIFE &&
        !copyChecked(
          raw,
          out as Record<string, unknown>,
          "imageUploadsInWidget hmacRequired visitorAnalytics visitorDeviceTracking showPoweredBy".split(
            " ",
          ),
          isBool,
        )) ||
      !copyChecked(raw, out as Record<string, unknown>, STR_KEYS, isNullStr)
    )
      return fail;
    if (raw.position !== undefined) {
      if (raw.position !== "left" && raw.position !== "right") return fail;
      out.position = raw.position;
    }
    return { success: true, data: out };
  },
};

/** The widget's base path on a Kaneo instance, custom domain, or reverse proxy (#318). */
export const widgetBase = (
  instanceUrl?: string,
  workspace?: string,
  baseUrl?: string,
) =>
  baseUrl
    ? baseUrl.replace(/\/+$/, "")
    : `${(instanceUrl ?? "").replace(/\/+$/, "")}/api/quills-public/${encodeURIComponent(workspace ?? "")}/widget`;

/**
 * Null when the instance says the widget is off or the workspace does not exist; `{}` when the
 * config could not be read, so a transient failure still shows the launcher. The version query
 * keeps this cross-origin GET free of custom-header preflights. Uses `credentials: "omit"` for
 * zero-cookie operation (#318).
 */
export async function fetchServerConfig(
  instanceUrl?: string,
  workspace?: string,
  signal?: AbortSignal,
  baseUrl?: string,
): Promise<ServerConfig | null> {
  try {
    const url = `${widgetBase(instanceUrl, workspace, baseUrl)}/config.json?sdk=${encodeURIComponent(SDK_VERSION)}`;
    const res = await fetch(url, { signal, credentials: "omit" });
    if (res.status === 404) return null;
    if (!res.ok) return {};
    // The Quills API wraps the config as { enabled, config }; config is null while the widget is off.
    const body: unknown = await res.json();
    if ((body as { enabled?: unknown } | null)?.enabled === false) return null;
    const parsed = serverConfigSchema.safeParse(
      body && typeof body === "object" && "config" in body
        ? (body as { config?: unknown }).config
        : body,
    );
    if (!parsed.success) return {};
    if (process.env.QUILLS_BROWSER_IIFE === "true") return parsed.data;
    // Kaneo has no pageview ingest route yet: keep host-page analytics and the device ID off.
    const {
      visitorAnalytics: _a,
      visitorDeviceTracking: _d,
      ...config
    } = parsed.data;
    return config;
  } catch {
    return {};
  }
}
