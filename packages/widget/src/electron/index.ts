import Quills from "../index.js";

/** Returns true when running inside an Electron renderer process. */
export function isElectronRuntime(): boolean {
  if (typeof navigator === "undefined") return false;
  return /\bElectron\//i.test(navigator.userAgent);
}

export interface ElectronBridgeOptions {
  /** Open external links in the OS browser (wire via preload `contextBridge` to `shell.openExternal`). */
  openExternal?: (url: string) => void | Promise<void>;
  /** Sync unread count to Electron's Dock / taskbar badge (`app.setBadgeCount`). */
  setBadgeCount?: (count: number) => void | Promise<void>;
  /** Non-PII desktop context attached to support conversations. */
  appInfo?: {
    appName?: string;
    appVersion?: string;
    os?: string;
    extra?: Record<string, string>;
  };
}

/**
 * Connects Kaneo's Quills Support Agent to Electron preload bridges (`shell.openExternal`,
 * `app.setBadgeCount`) and attaches desktop metadata. Returns a disposer function.
 */
export function attachElectronBridge(
  options: ElectronBridgeOptions = {},
): () => void {
  const unsubs: Array<() => void> = [];
  if (options.openExternal) {
    const fn = options.openExternal;
    Quills.setNavigateHandler((url) => {
      void Promise.resolve(fn(url)).catch(() => {});
    });
    unsubs.push(() => Quills.setNavigateHandler(null));
  }
  Quills.metadata({
    platform: "electron",
    ...(options.appInfo?.appName && { appName: options.appInfo.appName }),
    ...(options.appInfo?.appVersion && {
      appVersion: options.appInfo.appVersion,
    }),
    ...(options.appInfo?.os && { os: options.appInfo.os }),
    ...options.appInfo?.extra,
  });
  if (options.setBadgeCount) {
    const setBadge = options.setBadgeCount;
    unsubs.push(
      Quills.on("unread", ({ count }) => {
        void Promise.resolve(setBadge(count)).catch(() => {});
      }),
    );
  }
  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export { Quills };
