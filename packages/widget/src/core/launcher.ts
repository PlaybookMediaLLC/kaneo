import { ensureStyles, svgIcon } from "./style.js";
import { ensureAccessibleForeground } from "./contrast.js";
import { CHAT_CIRCLE, X } from "../icons/phosphor.js";
import { launcherCopy } from "./launcher-copy.js";

export interface LauncherOptions {
  placement: "left" | "right";
  /** Pixels from the bottom and the side edge; 20 by default. */
  offset?: { bottom?: number; side?: number };
  onClick: () => void;
  /** Optional intent callback (hover/focus) so the SDK can warm config on interaction (#316). */
  onIntent?: () => void;
  /**
   * Mount the button (and greeting) inside this element with absolute
   * positioning. Used by the admin live preview so the real launcher sits in
   * the fake page instead of `position: fixed` on the viewport.
   */
  root?: HTMLElement;
  /** The language of the launcher's accessible names; the browser language when unset. */
  locale?: string;
}

export interface LauncherHandle {
  el: HTMLButtonElement;
  setOpen(open: boolean): void;
  /** Replace the button colors (typically called after server config fetch). */
  setColors(colors: {
    backgroundColor?: string;
    foregroundColor?: string;
  }): void;
  /** Show an unread-count badge on the button (hidden at 0). Driven by the
   *  iframe's `quackback:unread` messages so a visitor sees waiting replies
   *  without opening the widget. */
  setUnread(count: number): void;
  /** Proactive greeting bubble beside the button (empty/unset hides it). Shown
   *  only while closed and not dismissed this browser session; clicking it opens
   *  the widget. Driven by the server config. */
  setGreeting(text: string | null | undefined): void;
  /** A one-off bubble (a new update) over the greeting; null removes it. Dismissal lasts this page. */
  announce(
    text: string | null,
    onClick?: () => void,
    avatarUrl?: string | null,
  ): void;
  /** Text label beside the icon — turns the circular button into a pill.
   *  Empty/unset restores the icon-only circle. Driven by the server config. */
  setLabel(text: string | null | undefined): void;
  /** Custom raster icon inside the launcher; null/empty/invalid restores the default SVG. */
  setIcon(url: string | null | undefined): void;
  /** Move the button (and its greeting bubble) between bottom corners. */
  setPlacement(side: "left" | "right"): void;
  /** Change the language of the launcher's accessible names. */
  setLocale(locale: string | undefined): void;
  /** Fade the button in. Called after initial colors are set to avoid a color flash. */
  reveal(): void;
  /** Hide or show both the button and any proactive greeting/announcement bubble. */
  setHidden(hidden: boolean): void;
  remove(): void;
}

// Default launcher colors — shown briefly before the server theme fetch
// completes, or as the permanent colors if the fetch fails.
const DEFAULT_BG = "#ffffff";
const DEFAULT_FG = "#171717";

const MESSENGER_ICON = svgIcon(22, CHAT_CIRCLE);

function safeIconUrl(raw: string | null | undefined): string | null {
  const s = raw?.trim();
  if (!s) return null;
  if (s.startsWith("/")) return /^\/[^/\\]/.test(s) ? s : null;
  try {
    const u = new URL(s);
    if (
      u.protocol === "https:" ||
      (u.protocol === "http:" &&
        (u.hostname === "localhost" || u.hostname === "127.0.0.1"))
    )
      return u.href;
  } catch {
    /* invalid URL */
  }
  return null;
}

function rectsOverlap(a: DOMRect, b: DOMRect, margin = 8): boolean {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0)
    return false;
  return !(
    a.right + margin < b.left ||
    a.left - margin > b.right ||
    a.bottom + margin < b.top ||
    a.top - margin > b.bottom
  );
}

const GREETING_DISMISS_KEY = "quackback:launcher-greeting-dismissed";

/** Clears the host sessionStorage greeting dismissal flag during logout/teardown. */
export function clearGreetingDismissed(): void {
  try {
    sessionStorage.removeItem(GREETING_DISMISS_KEY);
  } catch {
    /* private mode */
  }
}

export function createLauncher(opts: LauncherOptions): LauncherHandle {
  ensureStyles(opts.placement);
  const listeners = new AbortController();
  const listen = { signal: listeners.signal };
  // Unread counts only need attention while the widget is closed.
  let unreadCount = 0;
  let isOpen = false;
  let isHidden = false;
  let revealed = false;
  // Visible button label — when set, it doubles as the accessible name.
  let labelText = "";
  let greetingText: string | null = null;
  let announcement: {
    text: string;
    onClick: () => void;
    once: boolean;
  } | null = null;
  let localDismissed = false;
  const contained = Boolean(opts.root);
  const edge = contained ? "0px" : `${opts.offset?.side ?? 20}px`;
  const bottom = contained ? 0 : (opts.offset?.bottom ?? 20);
  const greetingDismissed = (): boolean => {
    if (contained) return localDismissed;
    try {
      return sessionStorage.getItem(GREETING_DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  };

  const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string) => {
    const n = document.createElement(tag);
    n.style.cssText = css;
    return n;
  };
  const attr = (n: Element, k: string, v: string) => n.setAttribute(k, v);
  const side = opts.placement === "left" ? "left" : "right";
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif";
  const flexCenter = "display:flex;align-items:center;justify-content:center";
  const pos = `position:${contained ? "absolute" : "fixed"}`;
  const btn = mk(
    "button",
    `${pos};bottom:${bottom}px;${side}:${edge};z-index:2147483647;${flexCenter};width:40px;height:40px;padding:0;border:0;border-radius:50%;background-color:${DEFAULT_BG};color:${DEFAULT_FG};font:600 14px ${font};cursor:pointer;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.13),0 1px 1.5px rgba(0,0,0,.04),0 8px 16px rgba(0,0,0,.05);opacity:0;transition:opacity 450ms ease,background-color 200ms cubic-bezier(.32,.72,0,1),transform 150ms ease-out`,
  );
  btn.type = "button";
  btn.className = "quackback-launcher";
  btn.inert = true;
  let copy = launcherCopy(opts.locale ?? navigator.language);

  const syncAriaLabel = () => {
    const base = isOpen ? copy.close : labelText || copy.open;
    attr(
      btn,
      "aria-label",
      !isOpen && unreadCount > 0 ? `${base} (${unreadCount} unread)` : base,
    );
  };
  syncAriaLabel();
  attr(btn, "aria-expanded", "false");

  const wrapper = mk(
    "div",
    "position:relative;display:flex;width:22px;height:22px;flex-shrink:0",
  );
  wrapper.innerHTML = MESSENGER_ICON;
  btn.appendChild(wrapper);

  const labelSpan = mk(
    "span",
    "display:none;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",
  );
  btn.appendChild(labelSpan);

  // Unread-count badge, top-right of the button. High-contrast red (#dc2626 on #fff >= 4.8:1).
  const badge = mk(
    "span",
    `position:absolute;top:-2px;right:-2px;${flexCenter};display:none;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#dc2626;color:#fff;font-size:11px;font-weight:700;line-height:1;box-shadow:0 0 0 2px rgba(255,255,255,.9);pointer-events:none`,
  );
  attr(badge, "aria-hidden", "true");
  btn.appendChild(badge);

  const renderBadge = () => {
    const show = unreadCount > 0 && !isOpen;
    badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    badge.style.display = show ? "flex" : "none";
    syncAriaLabel();
  };

  // Proactive greeting bubble — WCAG 2.2 AA: role="status", dismissible via >=24px button & Escape.
  const bubble = mk(
    "div",
    `${pos};bottom:${bottom + 64}px;${side}:${edge};z-index:2147483646;display:none;align-items:center;gap:8px;max-width:260px;padding:10px 12px;border-radius:14px;background:#fff;color:#111827;font:13px/1.35 ${font};box-shadow:0 12px 32px rgba(0,0,0,.22),0 4px 12px rgba(0,0,0,.12)`,
  );
  bubble.className = "quackback-greeting quackback-bubble";
  attr(bubble, "role", "status");
  attr(bubble, "aria-live", "polite");
  const bubbleText = mk(
    "button",
    "cursor:pointer;flex:1;border:0;background:transparent;color:inherit;font:inherit;text-align:start;padding:2px 0;min-height:24px",
  );
  bubbleText.type = "button";
  bubbleText.addEventListener(
    "click",
    () => {
      const open = announcement?.onClick;
      if (!open) return opts.onClick();
      announcement = null;
      renderGreeting();
      open();
    },
    listen,
  );
  // WCAG 2.5.8 target size >= 24x24px (28x28) and >= 4.5:1 contrast (#374151 on #ffffff = 10.3:1).
  const bubbleClose = mk(
    "button",
    `flex-shrink:0;${flexCenter};width:28px;height:28px;padding:0;border:0;border-radius:50%;background:transparent;color:#374151;font-size:16px;line-height:1;cursor:pointer`,
  );
  bubbleClose.type = "button";
  attr(bubbleClose, "aria-label", copy.dismiss);
  bubbleClose.innerHTML = svgIcon(12, X);
  const avatar = mk(
    "img",
    "order:-1;width:28px;height:28px;border-radius:50%;object-fit:cover;display:none",
  );
  avatar.alt = "";
  avatar.referrerPolicy = "no-referrer";
  avatar.addEventListener(
    "error",
    () => {
      avatar.style.display = "none";
    },
    listen,
  );
  const renderGreeting = () => {
    if (!announcement) avatar.style.display = "none";
    bubbleText.textContent = announcement?.text ?? greetingText ?? "";
    const show =
      !isHidden &&
      !isOpen &&
      (!!announcement || (!!greetingText && !greetingDismissed()));
    bubble.style.display = show ? "flex" : "none";
  };
  const dismissGreeting = () => {
    if (announcement) {
      announcement = null;
      return renderGreeting();
    }
    if (contained) {
      localDismissed = true;
    } else {
      try {
        sessionStorage.setItem(GREETING_DISMISS_KEY, "1");
      } catch {
        greetingText = null;
      }
    }
    renderGreeting();
  };
  bubbleClose.addEventListener("click", dismissGreeting, listen);
  bubble.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        dismissGreeting();
        btn.focus();
      }
    },
    listen,
  );
  bubble.append(bubbleText, avatar, bubbleClose);
  const mount = opts.root ?? document.body;
  mount.appendChild(bubble);

  btn.addEventListener("click", opts.onClick, listen);
  if (opts.onIntent) {
    const fireIntent = () => opts.onIntent?.();
    btn.addEventListener("pointerenter", fireIntent, { ...listen, once: true });
    btn.addEventListener("focus", fireIntent, { ...listen, once: true });
  }

  // WCAG 1.4.10 / 1.4.13 / 2.4.11: never cover focused host form fields or visible validation errors (#317).
  let occlusionRaf = 0;
  if (!contained) {
    const checkOcclusion = (
      target?: EventTarget | null,
      ignoreActiveElement = false,
    ) => {
      const el =
        target instanceof Element
          ? target
          : ignoreActiveElement
            ? null
            : document.activeElement;
      const btnRect = btn.getBoundingClientRect();
      const bubbleRect =
        bubble.style.display !== "none" ? bubble.getBoundingClientRect() : null;
      let hideBtn = false;
      let hideBubble = false;
      const test = (node: Element) => {
        if (btn.contains(node) || bubble.contains(node)) return;
        const rect = node.getBoundingClientRect();
        if (rectsOverlap(btnRect, rect)) hideBtn = true;
        if (bubbleRect && rectsOverlap(bubbleRect, rect)) hideBubble = true;
      };
      if (
        el instanceof HTMLElement &&
        el.matches(
          'input,textarea,select,[contenteditable=""],[contenteditable="true"]',
        )
      ) {
        test(el);
      }
      for (const err of document.querySelectorAll(
        '[aria-invalid="true"],[role="alert"]',
      )) {
        test(err);
        if (hideBtn && hideBubble) break;
      }
      const nextHideBtn = hideBtn && !btn.contains(document.activeElement);
      const nextHideBubble =
        hideBubble && !bubble.contains(document.activeElement);
      btn.classList.toggle("quackback-occluded", nextHideBtn);
      bubble.classList.toggle("quackback-occluded", nextHideBubble);
      btn.inert = !revealed || isOpen || nextHideBtn;
      bubble.inert = nextHideBubble;
    };
    const schedule = () => {
      if (occlusionRaf) cancelAnimationFrame(occlusionRaf);
      occlusionRaf = requestAnimationFrame(() => {
        occlusionRaf = 0;
        checkOcclusion();
      });
    };
    const passive = { ...listen, passive: true };
    document.addEventListener(
      "focusin",
      (e) => checkOcclusion(e.target),
      passive,
    );
    document.addEventListener(
      "focusout",
      (e) => {
        const next = (e as FocusEvent).relatedTarget;
        checkOcclusion(next, !(next instanceof Element));
      },
      passive,
    );
    addEventListener("scroll", schedule, { ...passive, capture: true });
    addEventListener("resize", schedule, passive);
  }

  let currentIconUrl: string | null = null;
  const restoreDefaultIcon = () => {
    currentIconUrl = null;
    wrapper.innerHTML = MESSENGER_ICON;
  };

  mount.appendChild(btn);

  return {
    el: btn,
    setOpen(open) {
      isOpen = open;
      if (open && announcement?.once) announcement = null;
      btn.style.visibility = open ? "hidden" : "visible";
      btn.inert = !revealed || open || isHidden;
      attr(btn, "aria-expanded", String(open));
      syncAriaLabel();
      renderBadge();
      renderGreeting();
    },
    setColors(colors) {
      const nextBg = colors.backgroundColor || DEFAULT_BG;
      btn.style.backgroundColor = nextBg;
      btn.style.color = ensureAccessibleForeground(
        nextBg,
        colors.foregroundColor || DEFAULT_FG,
        4.5,
      );
    },
    setUnread(count) {
      unreadCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
      renderBadge();
    },
    setGreeting(text) {
      const next = text?.trim() || null;
      if (contained && next !== greetingText) localDismissed = false;
      greetingText = next;
      renderGreeting();
    },
    announce(text, onClick, avatarUrl) {
      const url = safeIconUrl(avatarUrl);
      avatar.style.display = url ? "block" : "none";
      if (url) avatar.src = url;
      else avatar.removeAttribute("src");
      announcement =
        text && onClick
          ? { text, onClick, once: avatarUrl !== undefined }
          : null;
      renderGreeting();
    },
    setLabel(text) {
      labelText = text?.trim() ?? "";
      const show = labelText.length > 0;
      labelSpan.textContent = labelText;
      labelSpan.style.display = show ? "block" : "none";
      Object.assign(
        btn.style,
        show
          ? {
              width: "auto",
              borderRadius: "20px",
              padding: "0 16px 0 10px",
              gap: "8px",
            }
          : { width: "40px", borderRadius: "50%", padding: "0", gap: "0" },
      );
      syncAriaLabel();
    },
    setIcon(url) {
      const safe = safeIconUrl(url);
      if (!safe) {
        if (currentIconUrl !== null) restoreDefaultIcon();
        return;
      }
      if (safe === currentIconUrl) return;
      currentIconUrl = safe;
      const img = mk(
        "img",
        "width:22px;height:22px;object-fit:contain;border-radius:4px;display:block",
      );
      img.alt = "";
      attr(img, "aria-hidden", "true");
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        if (wrapper.firstChild === img) restoreDefaultIcon();
      };
      img.src = safe;
      wrapper.replaceChildren(img);
    },
    setLocale(locale) {
      copy = launcherCopy(locale ?? navigator.language);
      attr(bubbleClose, "aria-label", copy.dismiss);
      syncAriaLabel();
    },
    setPlacement(s) {
      for (const node of [btn, bubble]) {
        node.style.left = s === "left" ? edge : "";
        node.style.right = s === "right" ? edge : "";
      }
    },
    reveal() {
      revealed = true;
      btn.inert = isOpen || isHidden;
      btn.style.opacity = "1";
    },
    setHidden(hidden) {
      isHidden = hidden;
      btn.style.display = hidden ? "none" : "flex";
      btn.inert = !revealed || isOpen || hidden;
      renderGreeting();
    },
    remove() {
      if (occlusionRaf) cancelAnimationFrame(occlusionRaf);
      occlusionRaf = 0;
      listeners.abort();
      btn.remove();
      bubble.remove();
    },
  };
}
