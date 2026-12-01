import { ensureStyles } from "./style.js";
import { X } from "../icons/phosphor.js";

export interface PanelOptions {
  /** Widget URL — e.g. "https://kaneo.acme.com/api/quills-public/acme/widget". */
  widgetUrl: string;
  placement: "left" | "right";
  defaultBoard?: string;
  allowedBoards?: string[];
  changelogCategories?: string[];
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

/** The frame's accessible name, in the visitor's language where known. */
const FRAME_TITLE: Record<string, string> = {
  ar: "مساعدة",
  de: "Hilfe",
  es: "Ayuda",
  fr: "Aide",
  pl: "Pomoc",
  pt: "Ajuda",
  ru: "Помощь",
  uk: "Допомога",
  zh: "帮助",
  "zh-tw": "說明",
};

function frameTitle(locale: string | undefined): string {
  const tag = (locale ?? "").toLowerCase();
  return FRAME_TITLE[tag] ?? FRAME_TITLE[tag.split("-")[0]!] ?? "Help";
}

export function createPanel(opts: PanelOptions): PanelHandle {
  ensureStyles(opts.placement);

  const params = new URLSearchParams();
  if (opts.defaultBoard) params.set("board", opts.defaultBoard);
  for (const b of opts.allowedBoards ?? []) params.append("boardScope", b);
  for (const c of opts.changelogCategories ?? []) params.append("category", c);
  if (opts.showCloseButton) params.set("showClose", "1");
  if (opts.container) params.set("inline", "1");
  if (opts.locale) params.set("locale", opts.locale);
  const qs = params.toString();
  const url = qs ? `${opts.widgetUrl}?${qs}` : opts.widgetUrl;

  const backdrop = document.createElement("div");
  backdrop.className = "quackback-backdrop";
  const listeners = new AbortController();
  backdrop.addEventListener("click", opts.onBackdropClick, {
    signal: listeners.signal,
  });
  document.body.appendChild(backdrop);

  const panel = document.createElement("div");
  panel.className = "quackback-panel quackback-widget-iframe-wrapper";
  const inline = Boolean(opts.container);
  const title = frameTitle(opts.locale);
  if (inline) {
    panel.classList.add("quackback-inline");
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", title);
  } else {
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", title);
    panel.setAttribute("aria-modal", "false");
  }
  // Closed, the panel is only transparent: inert keeps its frame out of the
  // host page's tab order and the accessibility tree until it opens.
  panel.inert = !inline;
  (opts.container ?? document.body).appendChild(panel);

  const iframe = document.createElement("iframe");
  iframe.style.cssText =
    "width:100%;height:100%;border:none;color-scheme:normal";
  iframe.setAttribute("src", url);
  iframe.setAttribute("title", title);
  iframe.setAttribute(
    "sandbox",
    "allow-scripts allow-forms allow-same-origin allow-popups allow-downloads",
  );
  iframe.setAttribute("allow", "clipboard-write");
  if (typeof window !== "undefined" && window.crossOriginIsolated) {
    try {
      if (
        new URL(url, window.location.href).origin !== window.location.origin
      ) {
        iframe.setAttribute("credentialless", "");
      }
    } catch {
      iframe.setAttribute("credentialless", "");
    }
  }
  iframe.className = "quackback-widget-iframe";
  panel.appendChild(iframe);

  const fallbackClose = document.createElement("button");
  fallbackClose.type = "button";
  fallbackClose.className = "quackback-panel-close";
  fallbackClose.setAttribute("aria-label", "Close feedback widget");
  fallbackClose.innerHTML = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="${X}"/></svg>`;
  fallbackClose.addEventListener("click", opts.onBackdropClick, {
    signal: listeners.signal,
  });
  if (!inline) panel.appendChild(fallbackClose);

  let open = false;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let previousFocus: HTMLElement | null = null;
  const restoreFocus = () => {
    if (panel.contains(document.activeElement) && previousFocus?.isConnected)
      previousFocus.focus();
    previousFocus = null;
  };
  document.addEventListener(
    "keydown",
    (event) => {
      if (open && !inline && event.key === "Escape") opts.onBackdropClick();
    },
    { signal: listeners.signal },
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
      iframe.setAttribute("title", frameTitle(locale));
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
