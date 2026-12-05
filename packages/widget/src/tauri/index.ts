import Quills from "../index.js";
import { widgetBase } from "../core/config.js";
import type { EventMap, WidgetMode, WidgetViewName } from "../types.js";

/** Returns true when running inside a Tauri v1 or v2 webview. */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return "__TAURI_INTERNALS__" in w || "__TAURI__" in w;
}

export interface TauriBridgeOptions {
  /**
   * Open external http(s) links outside the Tauri webview (wire to `@tauri-apps/plugin-opener`'s
   * `openUrl`, e.g. `openExternalUrl: (url) => openUrl(url)`).
   */
  openExternalUrl?: (url: string) => void | Promise<void>;
  /**
   * Sync unread support replies to the native OS badge (e.g. macOS Dock badge via
   * `getCurrentWindow().setBadgeCount(count > 0 ? count : undefined)`).
   */
  onBadgeCount?: (count: number) => void | Promise<void>;
  /**
   * Trigger a native OS notification when unread support replies increase (wire to
   * `@tauri-apps/plugin-notification`).
   */
  onNotify?: (event: {
    unreadCount: number;
    delta: number;
  }) => void | Promise<void>;
  /** Non-PII desktop context attached to support conversations via `Quills.metadata(...)`. */
  appInfo?: {
    appName?: string;
    appVersion?: string;
    os?: string;
    tauriVersion?: string;
    extra?: Record<string, string>;
  };
  onAgentHandoff?: (payload: EventMap["agent:handoff"]) => void;
}

/**
 * Connects Kaneo's Quills Support Agent to Tauri desktop/mobile shell capabilities:
 * external link opening, OS unread badge, native notifications, and non-PII desktop metadata.
 * Returns a disposer function to detach listeners cleanly on unmount.
 */
export function attachTauriBridge(
  options: TauriBridgeOptions = {},
): () => void {
  const unsubs: Array<() => void> = [];
  if (options.openExternalUrl) {
    const openFn = options.openExternalUrl;
    Quills.setNavigateHandler((url) => {
      void Promise.resolve(openFn(url)).catch(() => {});
    });
    unsubs.push(() => Quills.setNavigateHandler(null));
  }

  const meta: Record<string, string> = {
    platform: "tauri",
    ...(options.appInfo?.appName && { appName: options.appInfo.appName }),
    ...(options.appInfo?.appVersion && {
      appVersion: options.appInfo.appVersion,
    }),
    ...(options.appInfo?.os && { os: options.appInfo.os }),
    ...(options.appInfo?.tauriVersion && {
      tauriVersion: options.appInfo.tauriVersion,
    }),
    ...options.appInfo?.extra,
  };
  Quills.metadata(meta);

  let previousUnread = Quills.getState().unreadCount;
  unsubs.push(
    Quills.on("unread", ({ count }) => {
      const delta = count - previousUnread;
      previousUnread = count;
      if (options.onBadgeCount) {
        void Promise.resolve(options.onBadgeCount(count)).catch(() => {});
      }
      if (delta > 0 && options.onNotify && !Quills.isOpen()) {
        void Promise.resolve(
          options.onNotify({ unreadCount: count, delta }),
        ).catch(() => {});
      }
    }),
  );

  if (options.onAgentHandoff) {
    unsubs.push(Quills.on("agent:handoff", options.onAgentHandoff));
  }

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

/**
 * Builds the hosted inline widget URL for launching Kaneo's support agent in a dedicated
 * secondary Tauri `WebviewWindow` (`new WebviewWindow("support", { url })`).
 */
export function buildTauriSupportWindowUrl(options: {
  instanceUrl?: string;
  workspace?: string;
  baseUrl?: string;
  mode?: WidgetMode;
  initialView?: WidgetViewName;
  locale?: string;
}): string {
  const base = widgetBase(
    options.instanceUrl,
    options.workspace,
    options.baseUrl,
  );
  const params = new URLSearchParams({ inline: "1" });
  if ((options.mode ?? "support") === "support") params.set("mode", "support");
  if (options.initialView) params.set("view", options.initialView);
  if (options.locale) params.set("locale", options.locale);
  return `${base}/?${params.toString()}`;
}

/**
 * Generates a strict `tauri.conf.json` `app.security.csp` policy that allows embedding
 * Kaneo's Quills Support Agent from `kaneoOrigin` while preserving Tauri IPC security.
 */
export function buildTauriCsp(
  instanceOrigin: string,
  extra?: { connectSrc?: string[]; imgSrc?: string[] },
): string {
  const parsed = new URL(instanceOrigin);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Quills: instanceOrigin must be an http(s) URL");
  }
  const origin = parsed.origin;
  const connect = [
    "ipc:",
    "http://ipc.localhost",
    origin,
    ...(extra?.connectSrc ?? []),
  ].join(" ");
  const img = [
    "'self'",
    "data:",
    "blob:",
    origin,
    ...(extra?.imgSrc ?? []),
  ].join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' ${origin}`,
    "style-src 'self' 'unsafe-inline'",
    `frame-src 'self' ${origin}`,
    `img-src ${img}`,
    `connect-src ${connect}`,
  ].join("; ");
}

export { Quills };
