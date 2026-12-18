import { proactiveWrites } from "./proactive.js";
import type {
  WidgetWrite,
  OpenOptions,
  WidgetUser,
  EventName,
  EventHandler,
} from "../types.js";
import { createEmitter } from "./events.js";
import {
  createBridge,
  type Bridge,
  type InboundMessage,
  type OutboundMessage,
} from "./postmessage.js";
import {
  clearGreetingDismissed,
  createLauncher,
  type LauncherHandle,
} from "./launcher.js";
import { createPanel, type PanelHandle } from "./panel.js";
import {
  fetchServerConfig,
  serverConfigSchema,
  widgetBase,
  type ServerConfig,
} from "./config.js";
import { createTracker, type Tracker } from "./tracker.js";
import { clearDeviceId, getOrCreateDeviceId } from "./device.js";
import { removeStyles } from "./style.js";
import { privacyOptedOut } from "./privacy.js";
import { capturePage } from "./capture.js";
import {
  initOptionsSchema,
  identitySchema,
  isRec,
  isSafeHttpUrl,
  themeSchema,
  type RuntimeInitOptions,
} from "./options.js";
import type { EventMap } from "./protocol.js";
import { launcherCopy } from "./launcher-copy.js";

declare const process: { env: { QUILLS_BROWSER_IIFE?: string } };

export type WidgetState = EventMap["statechange"];
export type IdentifyResult = {
  success: boolean;
  user: WidgetUser | null;
  error?: string;
  /** Token claims that Kaneo received but did not apply, such as an attribute with no definition. */
  warnings?: Array<{ code: string; field: string }>;
};
type Theme = WidgetState["theme"];

type Command =
  | "write"
  | "init"
  | "identify"
  | "logout"
  | "open"
  | "close"
  | "showLauncher"
  | "hideLauncher"
  | "destroy"
  | "metadata"
  | "setPageContext"
  | "setNavigateHandler"
  | "tracking"
  | "on"
  | "off"
  | "toggle"
  | "setTheme"
  | "setLocale";

// Only the browser queue already requires both globals at module load.
const hasDom = () =>
  process.env.QUILLS_BROWSER_IIFE === "true" ||
  (typeof window !== "undefined" && typeof document !== "undefined");

export interface SDK {
  dispatch(command: Command, arg1?: unknown, arg2?: unknown): unknown;
  isOpen(): boolean;
  getUser(): WidgetUser | null;
  isIdentified(): boolean;
  getState(): WidgetState;
}

export function createSDK(): SDK {
  let config: RuntimeInitOptions | null = null;
  // Monotonic token incremented on every init and destroy so in-flight async
  // work (config fetch, reveal fallback, idle preload) stays valid across
  // non-destructive config updates like setLocale() or showLauncher().
  let initGeneration = 0;
  const writes = proactiveWrites();
  let launcher: LauncherHandle | null = null;
  let panel: PanelHandle | null = null;
  let bridge: Bridge | null = null;
  let unsubBridge: (() => void) | null = null;
  let ready = false;
  let identifying = false;
  let loggingOut = false;
  let logoutTimer: number | null = null;
  let logoutResolve: (() => void) | null = null;
  function clearLogoutWait(skipResolve = false): void {
    if (logoutTimer !== null) clearTimeout(logoutTimer);
    logoutTimer = null;
    const fn = logoutResolve;
    logoutResolve = null;
    if (!skipResolve) fn?.();
  }
  function clearBound(): void {
    if (!bound) return;
    bound.el.removeEventListener("click", bound.onClick);
    bound.el.removeAttribute("data-quills-unread");
    bound = null;
  }
  function settlePending(error: string): void {
    writes.cancel();
    for (const settle of [sentResult, queuedResult])
      settle?.({ success: false, user: null, error });
    sentResult = queuedResult = null;
    pendingIdentify = null;
    pendingIdentifyPresent = false;
  }
  function detachFrame(removeSheet = false, hidePanel = false): () => void {
    const oldPanel = panel;
    const oldBridge = bridge;
    unsubBridge?.();
    unsubBridge = null;
    mobileCleanup?.();
    mobileCleanup = mobileMql = null;
    panel = bridge = null;
    ready = identifying = false;
    if (hidePanel) oldPanel?.hide();
    return () => {
      oldPanel?.destroy();
      oldBridge?.dispose();
      if (removeSheet && !config) removeStyles();
    };
  }
  let configAbort: AbortController | null = null;
  let revealTimer: number | null = null;
  let loadTimer: number | null = null;
  let loadErrorCb: ((error: { code: string; message: string }) => void) | null =
    null;
  let navigateHandler: ((url: string) => void) | null = null;
  let customPageUrl: string | null = null;
  let fallbackLink: HTMLAnchorElement | null = null;
  let metadata: Record<string, string> | null = null;
  // `pendingIdentify` can be an Identity, `{anonymous: true}`, or `null` (logout).
  // `pendingIdentifyPresent` distinguishes "nothing queued" from "logout queued".
  let pendingIdentify: unknown = null;
  let pendingIdentifyPresent = false;
  let pendingOpen: OpenOptions | null = null;
  let panelOpen = false;
  let currentUser: WidgetUser | null = null;
  // Effective launcher/panel corner: the init `placement` until the server
  // config's `position` (the workspace's widget setting) overrides it.
  let placement: "left" | "right" = "right";
  let mobileMql: MediaQueryList | null = null;
  let mobileCleanup: (() => void) | null = null;
  let tracker: Tracker | null = null;
  // The host page's say on pageview tracking (for example its consent
  // banner). Tracking runs only when both the host and the instance allow it.
  let hostTracking = true;
  let analyticsConfig: { instanceUrl: string; deviceTracking: boolean } | null =
    null;
  let pendingDevice: string | null = null;
  let pendingResumeToken: string | null = null;
  const emitter = createEmitter();
  let unreadCount = 0;
  /** The host's theme choice (init `theme` or setTheme); null follows the workspace setting. */
  let hostTheme: Theme | null = null;
  let pendingLocale: string | null = null;
  let serverTheme: ServerConfig["theme"];
  let lastServerConfig: ServerConfig | null = null;
  let launcherHidden = false;
  let serverDisabled = false;
  let revealElapsed = false;
  /** A host element bound with `launcher: { selector }`, and its click handler. */
  let bound: { el: Element; onClick: () => void } | null = null;
  /** identify() promises: the one sent to the iframe, and the one queued behind it. */
  let sentResult: ((result: IdentifyResult) => void) | null = null;
  /** `announcements: "full"` opens an update at most once per initialization. */
  let announcedOpen = false;
  let queuedResult: ((result: IdentifyResult) => void) | null = null;

  function state(): WidgetState {
    return {
      initialized: config !== null,
      open: panelOpen,
      placement,
      theme: hostTheme ?? serverThemeMode(),
      locale: config?.locale ?? pendingLocale ?? null,
      unreadCount,
      user: currentUser,
      identified: currentUser !== null,
    };
  }
  const changed = () => emitter.emit("statechange", state());
  const fail = (code: string, message: string) =>
    emitter.emit("error", { code, message });
  function clearLoadFallback(): void {
    if (loadTimer !== null) clearTimeout(loadTimer);
    loadTimer = null;
    fallbackLink?.remove();
    fallbackLink = null;
  }
  function triggerLoadError(code: string, message: string): void {
    fail(code, message);
    loadErrorCb?.({ code, message });
    if (config?.fallbackEmail && !fallbackLink && hasDom()) {
      const a = document.createElement("a");
      a.href = `mailto:${config.fallbackEmail}`;
      a.textContent = "Email us";
      a.dataset.quillsFallback = "true";
      a.style.cssText = `position:fixed;z-index:2147483647;bottom:16px;${placement}:16px;border-radius:20px;padding:8px 14px;background:#111;color:#fff`;
      document.body.appendChild(a);
      fallbackLink = a;
    }
  }
  function serverThemeMode(): Theme {
    const mode = serverTheme?.themeMode ?? "user";
    return mode === "user" ? "auto" : mode;
  }

  const send = (
    name:
      | "write"
      | "init"
      | "identify"
      | "logout"
      | "device"
      | "metadata"
      | "open"
      | "locale"
      | "theme"
      | "mobile"
      | "capture-result",
    data?: unknown,
  ): void => {
    if (ready && bridge)
      bridge.send(`quackback:${name}` as InboundMessage["type"], data);
  };

  const sendMobileState = () => send("mobile", !!mobileMql?.matches);

  const baseFor = () =>
    widgetBase(config!.instanceUrl, config!.workspace, config!.baseUrl);

  function iframeOrigin(): string {
    return new URL(baseFor(), window.location.href).origin;
  }

  /**
   * The host metadata with the page the visitor is on, for the next feedback post. The query and
   * the fragment stay out: they can hold tokens.
   */
  function sendContext(): void {
    if (!ready || !bridge || !hasDom()) return;
    const { protocol, origin, pathname } = window.location;
    const share = config?.pageUrl ?? "path";
    const resolvedPageUrl =
      share === "none"
        ? undefined
        : customPageUrl
          ? customPageUrl
          : /^https?:$/.test(protocol)
            ? share === "origin"
              ? origin
              : origin + pathname
            : undefined;
    send("metadata", {
      ...metadata,
      ...(resolvedPageUrl && { pageUrl: resolvedPageUrl }),
    });
  }

  /** Only the open panel asks, after the visitor pressed its capture button. */
  let capturing = false;
  async function capture(id: string): Promise<void> {
    const target = bridge;
    if (!target || !config) return;
    let image: Blob | null = null;
    if (panelOpen && !capturing) {
      capturing = true;
      try {
        image = await capturePage(
          (element) =>
            !!element.closest(
              ".quackback-launcher, .quackback-greeting, .quackback-panel, .quackback-backdrop",
            ),
          `${baseFor()}/capture.js`,
        );
      } catch {
        image = null;
      } finally {
        capturing = false;
      }
    }
    if (bridge === target)
      target.send("quackback:capture-result", { id, image });
  }

  function onIframeMessage(msg: OutboundMessage) {
    switch (msg.type.slice(10)) {
      case "ready":
        ready = true;
        panel?.markReady();
        flushIdentity();
        if (config?.locale) send("locale", config.locale);
        if (hostTheme) send("theme", hostTheme);
        sendContext();
        if (
          process.env.QUILLS_BROWSER_IIFE !== "true" &&
          pendingDevice &&
          hostTracking &&
          !privacyOptedOut()
        ) {
          send("device", pendingDevice);
          pendingDevice = null;
        }
        if (pendingOpen) {
          send("open", pendingOpen);
          pendingOpen = null;
        }
        sendMobileState();
        clearLoadFallback();
        emitter.emit("ready", {});
        break;
      case "close":
        dispatch("close");
        break;
      case "unread": {
        const { count } = msg as Extract<
          OutboundMessage,
          { type: "quackback:unread" }
        >;
        if (loggingOut) break;
        unreadCount = count;
        launcher?.setUnread(count);
        bound?.el.setAttribute("data-quills-unread", String(count));
        emitter.emit("unread", { count });
        changed();
        break;
      }
      case "expand":
        panel?.setExpanded(
          (msg as Extract<OutboundMessage, { type: "quackback:expand" }>)
            .expanded,
        );
        break;
      case "write-result":
        writes.receive(
          msg as Extract<OutboundMessage, { type: "quackback:write-result" }>,
          currentUser?.id,
          baseFor(),
          panelOpen ? null : launcher,
          (conversationId) => dispatch("open", { conversationId }),
        );
        break;
      case "identify-result": {
        const m = msg as Extract<
          OutboundMessage,
          { type: "quackback:identify-result" }
        >;
        if (!identifying) break;
        identifying = false;
        const settle = sentResult;
        sentResult = null;
        if (pendingIdentifyPresent) {
          settle?.({ success: false, user: null, error: "Superseded" });
          flushIdentity();
          break;
        }
        loggingOut = false;
        currentUser = m.success ? (m.user ?? null) : null;
        const result: IdentifyResult = {
          success: m.success,
          user: currentUser,
          ...(m.error && { error: m.error }),
          ...(m.warnings?.length && { warnings: m.warnings }),
        };
        emitter.emit("identify", {
          ...result,
          anonymous: m.success && !currentUser,
        });
        settle?.(result);
        if (!m.success) fail("IDENTIFY_FAILED", m.error ?? "Identify failed");
        changed();
        break;
      }
      case "auth-change":
        if (!identifying && !pendingIdentifyPresent)
          currentUser = (
            msg as Extract<OutboundMessage, { type: "quackback:auth-change" }>
          ).user;
        break;
      case "event": {
        const m = msg as Extract<OutboundMessage, { type: "quackback:event" }>;
        emitter.emit(m.name, m.payload);
        break;
      }
      case "capture":
        void capture(
          (msg as Extract<OutboundMessage, { type: "quackback:capture" }>).id,
        );
        break;
      case "announce": {
        const m = msg as Extract<
          OutboundMessage,
          { type: "quackback:announce" }
        >;
        if (loggingOut) break;
        emitter.emit("announcement", { entryId: m.entryId, title: m.title });
        const mode = config?.announcements ?? "whisper";
        const target = { view: "changelog" as const, entryId: m.entryId };
        if (mode === "none" || panelOpen) break;
        if (m.open || mode === "full") {
          if (!announcedOpen && document.visibilityState === "visible") {
            announcedOpen = true;
            dispatch("open", target);
          }
          break;
        }
        launcher?.announce(
          launcherCopy(config?.locale ?? navigator.language).newUpdate.replace(
            "{title}",
            m.title,
          ),
          () => dispatch("open", target),
        );
        break;
      }
      case "navigate": {
        const { url } = msg as Extract<
          OutboundMessage,
          { type: "quackback:navigate" }
        >;
        if (isSafeHttpUrl(url)) {
          if (navigateHandler) navigateHandler(url);
          else window.open(url, "_blank", "noopener,noreferrer");
        }
        break;
      }
    }
  }

  // Pending idle-time panel preload (see the init case). Cancelled on
  // destroy and made moot by an early open(), which creates the panel itself.
  let cancelPreload: (() => void) | null = null;

  function schedulePanelPreload(): void {
    if (panel || cancelPreload) return;
    const w = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const gen = initGeneration;
    const run = () => {
      if (!config || initGeneration !== gen) return;
      cancelPreload = null;
      if (!panel) ensurePanel();
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(run, { timeout: 2500 });
      cancelPreload = () => w.cancelIdleCallback?.(id);
    } else {
      const id = setTimeout(run, 200);
      cancelPreload = () => clearTimeout(id);
    }
  }

  function cancelPanelPreload(): void {
    cancelPreload?.();
    cancelPreload = null;
  }

  function resolveElement(ref: string | Element): Element | null {
    if (typeof ref !== "string") return ref;
    return queryEl(ref);
  }

  function readResumeToken(): string | null {
    const h = hasDom() ? location.hash : "";
    const m = /(?:^#|&)quills_resume=([^&]+)/.exec(h);
    if (!m?.[1]) return null;
    try {
      history.replaceState(
        null,
        "",
        location.href.split("#")[0] + h.replace(m[0], "").replace(/^&/, "#"),
      );
    } catch {
      return m[1];
    }
    return m[1];
  }

  function resolveResumeWidgetUrl(): string {
    const base = baseFor();
    const u = config!.baseUrl ? `${base}/` : base;
    const t = pendingResumeToken ?? readResumeToken();
    pendingResumeToken = null;
    return t ? `${u}#quills_resume=${t}` : u;
  }

  function armLoadTimeout(): void {
    if (ready || loadTimer !== null || (!loadErrorCb && !config!.fallbackEmail))
      return;
    const timeoutMs = config!.loadTimeoutMs ?? 3000;
    const gen = initGeneration;
    loadTimer = setTimeout(() => {
      loadTimer = null;
      if (config && initGeneration === gen && !ready) {
        triggerLoadError("LOAD_TIMEOUT", "Load timeout");
      }
    }, timeoutMs) as unknown as number;
  }

  function ensurePanel(): PanelHandle {
    if (panel) return panel;
    cancelPanelPreload();
    const container = config!.container
      ? (resolveElement(config!.container) ?? undefined)
      : undefined;
    const createdPanel = createPanel({
      widgetUrl: resolveResumeWidgetUrl(),
      placement,
      defaultBoard: config!.defaultBoard,
      product: config!.product,
      allowedBoards: config!.allowedBoards,
      changelogCategories: config!.changelogCategories,
      mode: config!.mode,
      initialView: config!.initialView,
      tabs: config!.tabs,
      container,
      // The open panel covers the launcher; closing belongs inside the iframe. Inline has neither.
      showCloseButton: !container,
      locale: config!.locale,
      onBackdropClick: () => dispatch("close"),
    });
    panel = createdPanel;
    armLoadTimeout();
    bridge = createBridge({
      getIframe: () => createdPanel.iframe,
      origin: iframeOrigin(),
    });
    unsubBridge = bridge.onMessage(onIframeMessage);
    mobileMql = window.matchMedia("(max-width: 760px)");
    const mql = mobileMql;
    mql.addEventListener("change", sendMobileState);
    const onPopState = () => {
      if (panelOpen || config?.container) sendContext();
    };
    window.addEventListener("popstate", onPopState);
    mobileCleanup = () => {
      mql.removeEventListener("change", sendMobileState);
      window.removeEventListener("popstate", onPopState);
    };
    return panel;
  }

  function flushIdentity(): void {
    if (!ready || !bridge || identifying || !pendingIdentifyPresent) return;
    const identity = pendingIdentify;
    pendingIdentify = null;
    pendingIdentifyPresent = false;
    identifying = true;
    sentResult = queuedResult;
    queuedResult = null;
    try {
      bridge.send("quackback:identify", identity);
    } catch (error) {
      identifying = false;
      throw error;
    }
  }

  function sendIdentity(data: unknown): Promise<IdentifyResult> {
    writes.cancel();
    launcher?.announce(null);
    currentUser = null;
    // Only the latest queued identity is sent; an older queued one settles as superseded.
    queuedResult?.({ success: false, user: null, error: "Superseded" });
    const result = new Promise<IdentifyResult>((resolve) => {
      queuedResult = resolve;
    });
    pendingIdentify = data;
    pendingIdentifyPresent = true;
    flushIdentity();
    return result;
  }

  function applyServerTheme(serverCfg: ServerConfig) {
    serverTheme = serverCfg.theme;
    const t = serverCfg.theme;
    if (!launcher || !t) return;
    const mode = hostTheme ?? t.themeMode ?? "user";
    const prefersDark =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-color-scheme: dark)").matches;
    const dark =
      mode === "dark" || ((mode === "auto" || mode === "user") && prefersDark);
    launcher.setColors({
      backgroundColor:
        (dark ? (t.darkPrimary ?? t.lightPrimary) : t.lightPrimary) ??
        undefined,
      foregroundColor:
        (dark
          ? (t.darkPrimaryForeground ?? t.lightPrimaryForeground)
          : t.lightPrimaryForeground) ?? undefined,
    });
  }

  function applyLauncherServerConfig(
    target: LauncherHandle | null,
    serverConfig: ServerConfig,
  ): void {
    applyServerTheme(serverConfig);
    if (!target) return;
    target.setGreeting(serverConfig.launcherGreeting);
    target.setLabel(serverConfig.launcherLabel);
    if (serverConfig.launcherIconUrl !== undefined)
      target.setIcon(serverConfig.launcherIconUrl);
  }

  // Reveal the launcher only after brand colors are set (or via the fallback
  // if the config fetch is slow/fails), so users never see the default color
  // flash before the brand color lands.
  const LAUNCHER_REVEAL_FALLBACK_MS = 1800;
  /** Only the current initialization may apply server-controlled state. */
  function applyServerConfig(serverConfig: ServerConfig, gen: number): void {
    if (!config || initGeneration !== gen) return;
    lastServerConfig = serverConfig;
    applyLauncherServerConfig(launcher, serverConfig);
    if (serverConfig.position) {
      placement = serverConfig.position;
      launcher?.setPlacement(placement);
      panel?.setPlacement(placement);
    }
    // Host-page pageview tracking is instance-controlled: it starts only when
    // the server config enables visitor analytics, and only if this init is
    // still the live one. The durable device id is a separate opt-in on top.
    if (
      process.env.QUILLS_BROWSER_IIFE !== "true" &&
      serverConfig.visitorAnalytics === true &&
      config.instanceUrl
    ) {
      analyticsConfig = {
        instanceUrl: config.instanceUrl,
        deviceTracking: serverConfig.visitorDeviceTracking === true,
      };
      startTracking();
    }
  }

  function startTracking(): void {
    // Host-page pageview tracking is off on Kaneo (config.ts strips visitorAnalytics),
    // so skip bundling tracker/device/privacy code in the hosted browser IIFE (#316).
    if (process.env.QUILLS_BROWSER_IIFE !== "true") {
      // A running tracker is left alone: restarting it would count the current
      // page again.
      if (!hostTracking || !analyticsConfig || tracker || privacyOptedOut())
        return;
      const deviceId = analyticsConfig.deviceTracking
        ? getOrCreateDeviceId()
        : null;
      tracker = createTracker(analyticsConfig.instanceUrl, deviceId);
      try {
        tracker.start();
      } catch {
        stopTracking();
        return;
      }
      // The iframe links the device to the session's principal; queue
      // until the panel reports ready if it hasn't yet.
      if (deviceId) {
        if (ready && bridge) bridge.send("quackback:device", deviceId);
        else pendingDevice = deviceId;
      }
    }
  }

  function stopTracking(): void {
    if (process.env.QUILLS_BROWSER_IIFE !== "true") {
      tracker?.stop();
      tracker = null;
      pendingDevice = null;
    }
  }

  let configLoaded = false;

  function queryEl(selector: string): Element | null {
    try {
      return document.querySelector(selector);
    } catch {
      return null;
    }
  }

  const getBakedConfig = (instanceUrl?: string) => {
    const baked = window.__QUACKBACK_CONFIG__;
    return baked !== undefined &&
      (!window.__QUACKBACK_URL__ || window.__QUACKBACK_URL__ === instanceUrl)
      ? baked
      : undefined;
  };

  function loadServerConfig(gen: number): void {
    const active = config;
    if (configLoaded || configAbort || !active || initGeneration !== gen)
      return;
    const reveal = () => {
      if (initGeneration !== gen) return;
      revealElapsed = true;
      launcher?.reveal();
    };
    const baked = getBakedConfig(active.instanceUrl);
    if (baked !== undefined) {
      configLoaded = true;
      const parsed = serverConfigSchema.safeParse(baked);
      applyServerConfig(parsed.success ? parsed.data : {}, gen);
      reveal();
      return;
    }
    const controller = new AbortController();
    configAbort = controller;
    const fallback = setTimeout(
      reveal,
      LAUNCHER_REVEAL_FALLBACK_MS,
    ) as unknown as number;
    revealTimer = fallback;
    void fetchServerConfig(
      active.instanceUrl,
      active.workspace,
      controller.signal,
      active.baseUrl,
      () => {
        if (initGeneration === gen && config && !ready) {
          triggerLoadError("CONFIG_LOAD_ERROR", "Config load error");
        }
      },
    )
      .then((serverConfig) => {
        if (initGeneration !== gen || !config) return;
        configLoaded = true;
        if (serverConfig) return applyServerConfig(serverConfig, gen);
        // The widget is off or the workspace does not exist: remove the launcher and cancel
        // any idle panel preload, but keep `config` so an explicit host `open()` still shows
        // the unavailable panel.
        serverDisabled = true;
        clearBound();
        cancelPanelPreload();
        if (!panelOpen) {
          detachFrame()?.();
          settlePending("Widget disabled");
        }
        launcher?.remove();
        launcher = null;
        fail("WIDGET_DISABLED", "Widget disabled");
      })
      .finally(() => {
        clearTimeout(fallback);
        if (initGeneration !== gen) return;
        configAbort = null;
        revealTimer = null;
        reveal();
      });
  }

  function bindCustomLauncher(
    target: { selector: string } | { element: Element },
  ): void {
    const el = "element" in target ? target.element : queryEl(target.selector);
    if (!el) {
      fail(
        "LAUNCHER_NOT_FOUND",
        `No element matches ${"selector" in target ? target.selector : "element"}`,
      );
      return;
    }
    const onClick = () => dispatch("toggle");
    el.addEventListener("click", onClick);
    if (unreadCount > 0)
      el.setAttribute("data-quills-unread", String(unreadCount));
    bound = { el, onClick };
  }

  function createLauncherIfNeeded(): LauncherHandle | null {
    if (
      launcher ||
      bound ||
      !config ||
      config.launcher === false ||
      config.container
    )
      return launcher;
    if (typeof config.launcher === "object") {
      // The host's own element opens the widget, with the unread count as a data attribute.
      bindCustomLauncher(config.launcher);
      return null;
    }
    const gen = initGeneration;
    launcher = createLauncher({
      placement,
      offset: config.offset,
      locale: config.locale,
      onClick: () => dispatch("toggle"),
      onIntent: () => loadServerConfig(gen),
    });
    if (config.launcherIconUrl) launcher.setIcon(config.launcherIconUrl);
    if (launcherHidden) launcher.setHidden(true);
    return launcher;
  }

  function dispatch(cmd: Command, a?: unknown, b?: unknown): unknown {
    if (
      !hasDom() &&
      cmd !== "on" &&
      cmd !== "off" &&
      cmd !== "metadata" &&
      cmd !== "setPageContext" &&
      cmd !== "setNavigateHandler"
    ) {
      if (cmd === "write") return Promise.resolve({ success: false });
      if (cmd === "identify")
        return Promise.resolve({ success: false, user: null, error: "SSR" });
      if (
        cmd === "logout" ||
        (cmd === "destroy" &&
          (a as { clearConversationData?: unknown } | undefined)
            ?.clearConversationData === true)
      )
        return Promise.resolve();
      return;
    }
    switch (cmd) {
      case "init": {
        const next = initOptionsSchema.parse(a);
        if (next.container && !resolveElement(next.container))
          return fail(
            "CONTAINER_NOT_FOUND",
            `No element matches ${String(next.container)}`,
          );
        if (typeof next.launcher === "object" && "selector" in next.launcher) {
          try {
            document.querySelector(next.launcher.selector);
          } catch {
            return fail(
              "INVALID_OPTIONS",
              `Invalid launcher selector: ${next.launcher.selector}`,
            );
          }
        }
        // Validate before destroy so a bad re-init leaves the working instance intact.
        if (config) dispatch("destroy");
        const gen = ++initGeneration;
        loggingOut = false;
        configLoaded = false;
        serverDisabled = false;
        revealElapsed = false;
        const resolvedLocale = next.locale ?? pendingLocale ?? undefined;
        pendingLocale = resolvedLocale ?? null;
        config = resolvedLocale ? { ...next, locale: resolvedLocale } : next;
        loadErrorCb =
          isRec(a) && typeof a.onLoadError === "function"
            ? (a.onLoadError as (e: { code: string; message: string }) => void)
            : null;
        if (isRec(a) && typeof a.onNavigate === "function") {
          navigateHandler = a.onNavigate as (url: string) => void;
        }
        if (next.theme !== undefined) hostTheme = next.theme;
        announcedOpen = false;
        // Only an explicit option changes the host's choice, so a withdrawal
        // made before init, or before a re-init, is never silently undone.
        if (process.env.QUILLS_BROWSER_IIFE !== "true") {
          if (next.tracking !== undefined) hostTracking = next.tracking;
          if (!hostTracking) clearDeviceId();
        }
        placement = next.placement ?? "right";
        createLauncherIfNeeded();
        pendingResumeToken = readResumeToken();
        if (config.identity !== undefined) {
          sendIdentity(config.identity);
        } else if (
          !pendingResumeToken &&
          !pendingIdentifyPresent &&
          !identifying
        ) {
          sendIdentity({ anonymous: true });
        }
        // Facade-first (#316): by default (`preload: "interaction"`), make zero network requests
        // and mount no iframe until the visitor interacts or the host calls `open()`.
        // Inline containers and explicit `preload: "idle"` opt-ins still boot proactively.
        if (next.container || pendingResumeToken) {
          loadServerConfig(gen);
          dispatch("open");
        } else if (next.preload === "idle") {
          schedulePanelPreload();
          loadServerConfig(gen);
        } else if (getBakedConfig(next.instanceUrl) !== undefined) {
          loadServerConfig(gen);
        } else {
          revealElapsed = true;
          launcher?.reveal();
        }
        return;
      }
      case "write":
        if (
          !ready ||
          !currentUser ||
          !bridge ||
          identifying ||
          loggingOut ||
          pendingIdentifyPresent
        )
          return Promise.resolve({ success: false });
        return writes.start(a as WidgetWrite, currentUser.id, (payload) =>
          send("write", payload),
        );
      case "identify":
        return sendIdentity(identitySchema.parse(a ?? { anonymous: true }));
      case "logout": {
        if (!config?.container) {
          launcher?.setOpen(false);
          panel?.hide();
          panelOpen = false;
        }
        currentUser = null;
        unreadCount = 0;
        announcedOpen = false;
        launcher?.setUnread(0);
        launcher?.announce(null);
        bound?.el.removeAttribute("data-quills-unread");
        if (process.env.QUILLS_BROWSER_IIFE !== "true") {
          stopTracking();
          clearDeviceId();
        }
        clearGreetingDismissed();
        clearLogoutWait();
        if (!ready || !bridge) {
          loggingOut = false;
          void sendIdentity(null);
          changed();
          return Promise.resolve();
        }
        loggingOut = true;
        if (process.env.QUILLS_BROWSER_IIFE !== "true") send("device", null);
        const identityPromise = sendIdentity(null);
        changed();
        return new Promise<void>((resolve) => {
          const finish = () => {
            if (logoutResolve !== finish) return;
            clearLogoutWait(true);
            loggingOut = false;
            resolve();
          };
          logoutResolve = finish;
          logoutTimer = setTimeout(finish, 500) as unknown as number;
          void identityPromise.finally(finish);
        });
      }
      case "open": {
        // open before init is a no-op, matching close/hide
        if (!config) return fail("NOT_READY", "Init required");
        const opts = (a as OpenOptions) ?? {};
        // Warm server config on first open if facade deferred it until interaction.
        loadServerConfig(initGeneration);
        // The page may have changed since the last open in a single-page app.
        sendContext();
        if (ready && bridge) send("open", opts);
        else pendingOpen = opts;
        // The idle preload may not have fired yet — create the panel now.
        ensurePanel().show();
        launcher?.setOpen(true);
        panelOpen = true;
        const { view, postId, articleId, entryId, conversationId } =
          opts as EventMap["open"];
        emitter.emit("open", {
          view,
          postId,
          articleId,
          entryId,
          ...(conversationId ? { conversationId } : {}),
        });
        changed();
        return;
      }
      case "close":
        if (config?.container) return;
        launcher?.setOpen(false);
        panel?.hide();
        panelOpen = false;
        emitter.emit("close", {});
        changed();
        return;
      case "toggle":
        return dispatch(panelOpen ? "close" : "open");
      case "setTheme": {
        const theme = themeSchema.safeParse(a);
        if (!theme.success) return fail("INVALID_OPTIONS", "Invalid theme");
        hostTheme = theme.data;
        if (serverTheme) applyServerTheme({ theme: serverTheme });
        send("theme", theme.data);
        changed();
        return;
      }
      case "setLocale": {
        if (typeof a !== "string" || !a || a.length > 35)
          return fail("INVALID_OPTIONS", "Invalid locale");
        pendingLocale = a;
        if (config) config = { ...config, locale: a };
        send("locale", a);
        launcher?.setLocale(a);
        panel?.setLocale(a);
        changed();
        return;
      }
      case "showLauncher":
        launcherHidden = false;
        if (serverDisabled) return;
        if (!launcher) {
          if (config?.launcher === false)
            config = { ...config, launcher: true };
          const created = createLauncherIfNeeded();
          if (created) {
            if (unreadCount > 0) created.setUnread(unreadCount);
            if (panelOpen) created.setOpen(true);
            if (lastServerConfig) {
              applyLauncherServerConfig(created, lastServerConfig);
              created.reveal();
            } else if (!configAbort || revealElapsed) {
              created.reveal();
            }
          }
        } else {
          launcher.setHidden(false);
        }
        return;
      case "hideLauncher":
        launcherHidden = true;
        launcher?.setHidden(true);
        return;
      case "on":
        return emitter.on(a as EventName, b as EventHandler<EventName>);
      case "off":
        emitter.off(a as EventName, b as EventHandler<EventName> | undefined);
        return;
      case "metadata": {
        const patch = a as Record<string, string | null>;
        metadata = metadata ?? {};
        for (const k of Object.keys(patch)) {
          const v = patch[k];
          if (v === null) delete metadata[k];
          else metadata[k] = String(v);
        }
        sendContext();
        return;
      }
      case "setPageContext": {
        const ctx = a as { pathname?: string; url?: string } | null | undefined;
        if (!ctx) customPageUrl = null;
        else if (typeof ctx.url === "string" && isSafeHttpUrl(ctx.url)) {
          const u = new URL(ctx.url);
          customPageUrl = u.origin + u.pathname;
        } else if (typeof ctx.pathname === "string" && hasDom()) {
          const p =
            (ctx.pathname.startsWith("/") ? "" : "/") +
            ctx.pathname.split(/[?#]/)[0];
          customPageUrl = /^https?:$/.test(window.location.protocol)
            ? window.location.origin + p
            : p;
        }
        sendContext();
        return;
      }
      case "setNavigateHandler": {
        navigateHandler =
          typeof a === "function" ? (a as (url: string) => void) : null;
        return;
      }
      case "tracking":
        if (process.env.QUILLS_BROWSER_IIFE !== "true") {
          hostTracking = a === true;
          if (hostTracking) startTracking();
          else {
            stopTracking();
            clearDeviceId();
            send("device", null);
          }
        }
        return;
      case "destroy": {
        const clearData =
          (a as { clearConversationData?: unknown } | undefined)
            ?.clearConversationData === true;
        clearLogoutWait();
        loggingOut = false;
        clearBound();
        settlePending("Destroyed");
        unreadCount = 0;
        hostTheme = pendingLocale = lastServerConfig = null;
        serverTheme = undefined;
        launcherHidden = serverDisabled = revealElapsed = false;
        initGeneration += 1;
        configLoaded = false;
        config = null;
        configAbort?.abort();
        configAbort = null;
        if (revealTimer !== null) clearTimeout(revealTimer);
        revealTimer = null;
        clearLoadFallback();
        loadErrorCb = null;
        navigateHandler = null;
        customPageUrl = null;
        cancelPanelPreload();
        const oldBridge = bridge;
        const wasReady = ready;
        const teardown = detachFrame(true, clearData);
        launcher?.remove();
        if (process.env.QUILLS_BROWSER_IIFE !== "true") {
          stopTracking();
          if (clearData) clearDeviceId();
          analyticsConfig = null;
        }
        if (clearData) clearGreetingDismissed();
        launcher = null;
        metadata = pendingOpen = currentUser = null;
        panelOpen = false;
        placement = "right";
        if (!clearData) {
          teardown();
          changed();
          return;
        }
        changed();
        if (!wasReady || !oldBridge) {
          teardown();
          return Promise.resolve();
        }
        return new Promise<void>((resolve) => {
          let done = false;
          let unsub: (() => void) | null = null;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            unsub?.();
            teardown();
            resolve();
          };
          const timer = setTimeout(finish, 500);
          unsub = oldBridge.onMessage((msg) => {
            if (msg.type === "quackback:logout-complete") finish();
          });
          oldBridge.send("quackback:logout", { clearConversationData: true });
        });
      }
    }
  }

  return {
    dispatch,
    isOpen: () => panelOpen,
    getUser: () => currentUser,
    isIdentified: () => currentUser !== null,
    getState: state,
  };
}
