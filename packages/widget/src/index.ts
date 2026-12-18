import {
  createSDK,
  type IdentifyResult,
  type WidgetState,
} from "./core/sdk.js";
import type {
  WidgetWrite,
  WriteResult,
  InitOptions,
  Identity,
  OpenOptions,
  DestroyOptions,
  WidgetUser,
  WidgetViewName,
  WidgetTabKey,
  WidgetMode,
  EventName,
  EventMap,
  EventHandler,
  Unsubscribe,
} from "./types.js";

import { SDK_VERSION } from "./version.js";

export { SDK_VERSION };
export type {
  IdentifyResult,
  WidgetState,
  WidgetWrite,
  WriteResult,
  InitOptions,
  Identity,
  OpenOptions,
  DestroyOptions,
  WidgetUser,
  WidgetViewName,
  WidgetTabKey,
  WidgetMode,
  EventName,
  EventMap,
  EventHandler,
  Unsubscribe,
};

const sdk = createSDK();

function destroy(): void;
function destroy(options: { clearConversationData: true }): Promise<void>;
function destroy(options?: DestroyOptions): void | Promise<void>;
function destroy(options?: DestroyOptions): void | Promise<void> {
  return sdk.dispatch("destroy", options) as void | Promise<void>;
}

export const Quills = {
  version: SDK_VERSION,
  init(options: InitOptions): void {
    sdk.dispatch("init", options);
  },
  /** Resolves with the result once the widget confirms or refuses this identity. */
  identify(identity?: Identity): Promise<IdentifyResult> {
    return sdk.dispatch("identify", identity) as Promise<IdentifyResult>;
  },
  /** Send a host-authorized message to the currently identified visitor. */
  write(input: WidgetWrite): Promise<WriteResult> {
    return sdk.dispatch("write", input) as Promise<WriteResult>;
  },
  /** Revokes the active widget session on the server and scrubs host & iframe state. */
  logout(): Promise<void> {
    return sdk.dispatch("logout") as Promise<void>;
  },
  open(options?: OpenOptions): void {
    sdk.dispatch("open", options);
  },
  close(): void {
    sdk.dispatch("close");
  },
  /** Opens the panel when closed, closes it when open. */
  toggle(): void {
    sdk.dispatch("toggle");
  },
  /** Overrides the workspace theme; `error` reports an invalid value. */
  setTheme(theme: "auto" | "light" | "dark"): void {
    sdk.dispatch("setTheme", theme);
  },
  /** Changes the language without a reload. */
  setLocale(locale: string): void {
    sdk.dispatch("setLocale", locale);
  },
  showLauncher(): void {
    sdk.dispatch("showLauncher");
  },
  hideLauncher(): void {
    sdk.dispatch("hideLauncher");
  },
  // State queries — synchronous reads of internal state.
  isOpen(): boolean {
    return sdk.isOpen();
  },
  getUser(): WidgetUser | null {
    return sdk.getUser();
  },
  isIdentified(): boolean {
    return sdk.isIdentified();
  },
  /** A snapshot of the widget state; `statechange` fires when it changes. */
  getState(): WidgetState {
    return sdk.getState();
  },
  on<T extends EventName>(name: T, handler: EventHandler<T>): Unsubscribe {
    return sdk.dispatch("on", name, handler) as Unsubscribe;
  },
  off<T extends EventName>(name: T, handler?: EventHandler<T>): void {
    sdk.dispatch("off", name, handler);
  },
  metadata(patch: Record<string, string | null>): void {
    sdk.dispatch("metadata", patch);
  },
  /** Update the current SPA route pathname/URL for support context (e.g. Next.js router.push). */
  setPageContext(context: { pathname?: string; url?: string } | null): void {
    sdk.dispatch("setPageContext", context);
  },
  /** Override external link navigation (for Tauri, Electron, Wails, or Capacitor shells). */
  setNavigateHandler(handler: ((url: string) => void) | null): void {
    sdk.dispatch("setNavigateHandler", handler);
  },
  /** Allow or stop host-page visitor analytics; `false` also removes the stored device id. */
  tracking(enabled: boolean): void {
    sdk.dispatch("tracking", enabled);
  },
  destroy,
};

/** Albus alias for `Quills` — identical runtime singleton. */
export const Albus = Quills;

/** @deprecated Use `Quills` or `Albus`. The name of the SDK before the rename; it stays for existing imports. */
export const Quackback = Quills;

export default Quills;
