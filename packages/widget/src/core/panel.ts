import { ensureStyles, svgIcon } from "./style.js";
import { launcherCopy } from "./launcher-copy.js";
import type { WidgetMode, WidgetTabKey, WidgetViewName } from "./options.js";

export interface PanelOptions {
  /** Widget URL — e.g. "https://kaneo.acme.com/api/quills-public/acme/widget". */
  widgetUrl: string;
  placement: "left" | "right";
  defaultBoard?: string;
  /** Stable support product slug within this workspace. */
  product?: string;
  allowedBoards?: string[];
  changelogCategories?: string[];
  mode?: WidgetMode;
  initialView?: WidgetViewName;
  tabs?: Partial<Record<WidgetTabKey, boolean>>;
  showCloseButton?: boolean;
  locale?: string;
  /** Renders the panel inside this element, always open, instead of floating. */
  container?: Element;
  onBackdropClick: () => void;
}

export interface PanelHandle {
  iframe: HTMLIFrameElement;
  show(): void;
  hide(): void;
  /** Grow/shrink the panel for long-form content (transitioned via CSS). */
  setExpanded(expanded: boolean): void;
  /** Move the panel between bottom corners (rewrites the side-specific CSS). */
  setPlacement(side: "left" | "right"): void;
  /** Update the iframe's accessible title when the host changes locale. */
  setLocale(locale: string | undefined): void;
  /** The loaded iframe owns its close control; keep a host fallback until then. */
  markReady(): void;
  destroy(): void;
}

function setAttrs(el: Element, attrs: Record<string, string>): void {
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}

export function createPanel(opts: PanelOptions): PanelHandle {
  ensureStyles(opts.placement);

  const params = new URLSearchParams();
  for (const [k, v] of [
    ["product", opts.product],
    ["board", opts.defaultBoard],
    ["mode", opts.mode === "support" ? "support" : ""],
    ["view", opts.initialView],
    ["showClose", opts.showCloseButton ? "1" : ""],
    ["inline", opts.container ? "1" : ""],
    ["locale", opts.locale],
  ] as const) {
    if (v) params.set(k, v);
  }
  for (const b of opts.allowedBoards ?? []) params.append("boardScope", b);
  for (const c of opts.changelogCategories ?? []) params.append("category", c);
  for (const [k, v] of Object.entries(opts.tabs ?? {})) {
    if (v === false) params.append("hideTab", k);
  }
  const qs = params.toString();
  const [baseUrl, hash] = opts.widgetUrl.split("#");
  const url = `${baseUrl}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;

  const doc = document;
  const mk = <K extends keyof HTMLElementTagNameMap>(t: K) =>
    doc.createElement(t);
  const copy = launcherCopy(opts.locale);

  const backdrop = mk("div");
  backdrop.className = "quackback-backdrop";
  const listeners = new AbortController();
  const signal = { signal: listeners.signal };
  backdrop.addEventListener("click", opts.onBackdropClick, signal);
  doc.body.append(backdrop);

  const panel = mk("div");
  panel.className = "quackback-panel quackback-widget-iframe-wrapper";
  const inline = Boolean(opts.container);
  const title = copy.title;
  if (inline) {
    panel.classList.add("quackback-inline");
    setAttrs(panel, { role: "region", "aria-label": title });
  } else {
    setAttrs(panel, {
      role: "dialog",
      "aria-label": title,
      "aria-modal": "false",
    });
  }
  // Closed, the panel is only transparent: inert keeps its frame out of the
  // host page's tab order and the accessibility tree until it opens.
  panel.inert = !inline;
  (opts.container ?? doc.body).append(panel);

  const iframe = mk("iframe");
  iframe.style.cssText =
    "width:100%;height:100%;border:none;color-scheme:normal";
  setAttrs(iframe, {
    src: url,
    title,
    sandbox:
      "allow-scripts allow-forms allow-same-origin allow-popups allow-downloads",
    allow: "clipboard-write",
  });
  if (typeof window !== "undefined" && window.crossOriginIsolated) {
    let same = false;
    try {
      same = new URL(url, location.href).origin === location.origin;
    } catch {
      /* ignore */
    }
    if (!same) iframe.setAttribute("credentialless", "");
  }
  iframe.className = "quackback-widget-iframe";
  panel.append(iframe);

  const fallbackClose = mk("button");
  fallbackClose.type = "button";
  fallbackClose.className = "quackback-panel-close";
  fallbackClose.setAttribute("aria-label", copy.close);
  fallbackClose.innerHTML = svgIcon(16, "close");
  fallbackClose.addEventListener("click", opts.onBackdropClick, signal);
  if (!inline) panel.append(fallbackClose);

  let open = false;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let previousFocus: HTMLElement | null = null;
  const restoreFocus = () => {
    if (panel.contains(doc.activeElement) && previousFocus?.isConnected)
      previousFocus.focus();
    previousFocus = null;
  };
  doc.addEventListener(
    "keydown",
    (event) => {
      if (open && !inline && event.key === "Escape") opts.onBackdropClick();
    },
    signal,
  );

  const toggle = (cls: string, on: boolean) => {
    panel.classList.toggle(cls, on);
    backdrop.classList.toggle(cls, on);
  };
  return {
    iframe,
    show() {
      if (open || inline) return;
      open = true;
      clearTimeout(closeTimer);
      previousFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      panel.inert = false;
      panel.setAttribute("aria-modal", "true");
      toggle("quackback-closing", false);
      void panel.offsetHeight; // force reflow
      toggle("quackback-open", true);
      iframe.focus();
    },
    hide() {
      if (!open || inline) return;
      open = false;
      restoreFocus();
      clearTimeout(closeTimer);
      panel.inert = true;
      panel.setAttribute("aria-modal", "false");
      toggle("quackback-open", false);
      toggle("quackback-closing", true);
      closeTimer = setTimeout(() => toggle("quackback-closing", false), 300);
    },
    setExpanded(expanded) {
      panel.classList.toggle("quackback-expanded", expanded);
    },
    setPlacement(side) {
      ensureStyles(side);
    },
    setLocale(locale) {
      iframe.setAttribute("title", launcherCopy(locale).title);
    },
    markReady() {
      if (document.activeElement === fallbackClose) iframe.focus();
      fallbackClose.remove();
    },
    destroy() {
      clearTimeout(closeTimer);
      listeners.abort();
      restoreFocus();
      panel.remove();
      backdrop.remove();
    },
  };
}
