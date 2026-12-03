import { SDK_VERSION } from "../version.js";
import { isRec } from "./options.js";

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

function parseThemeConfig(
  raw: unknown,
): NonNullable<ServerConfig["theme"]> | null {
  if (!isRec(raw)) return null;
  const t: NonNullable<ServerConfig["theme"]> = {};
  if (
    !copyChecked(
      raw,
      t,
      [
        "lightPrimary",
        "lightPrimaryForeground",
        "darkPrimary",
        "darkPrimaryForeground",
      ],
      isNullStr,
    )
  )
    return null;
  if (raw.themeMode !== undefined) {
    if (
      raw.themeMode !== "light" &&
      raw.themeMode !== "dark" &&
      raw.themeMode !== "user"
    )
      return null;
    t.themeMode = raw.themeMode;
  }
  return t;
}

/** Unknown config fields are ignored; malformed known fields fail closed. */
export const serverConfigSchema = {
  safeParse(
    raw: unknown,
  ): { success: true; data: ServerConfig } | { success: false } {
    const fail = { success: false as const };
    if (!isRec(raw)) return fail;
    const out: ServerConfig = {};
    if (raw.theme !== undefined) {
      const t = parseThemeConfig(raw.theme);
      if (!t) return fail;
      out.theme = t;
    }
    if (raw.tabs !== undefined) {
      if (!isRec(raw.tabs)) return fail;
      const tabs: NonNullable<ServerConfig["tabs"]> = {};
      if (
        !copyChecked(
          raw.tabs,
          tabs,
          [
            "feedback",
            "changelog",
            "help",
            "chat",
            "messenger",
            "tickets",
            "home",
          ],
          isBool,
        )
      )
        return fail;
      out.tabs = tabs;
    }
    if (
      !copyChecked(
        raw,
        out as Record<string, unknown>,
        [
          "imageUploadsInWidget",
          "hmacRequired",
          "visitorAnalytics",
          "visitorDeviceTracking",
          "showPoweredBy",
        ],
        isBool,
      ) ||
      !copyChecked(
        raw,
        out as Record<string, unknown>,
        [
          "launcherGreeting",
          "launcherLabel",
          "launcherIconUrl",
          "brandName",
          "logoUrl",
        ],
        isNullStr,
      )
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
