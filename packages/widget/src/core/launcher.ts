import { ensureStyles, svgIcon } from "./style.js";
import { ensureAccessibleForeground } from "./contrast.js";
import { launcherCopy } from "./launcher-copy.js";
import { parseHttp } from "./options.js";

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

export interface AnnouncementCard {
  title: string;
  excerpt?: string;
  coverImageUrl?: string;
  categoryName?: string;
  categoryColor?: string;
  cta?: string;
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
  /** A one-off bubble or visual release card over the greeting; null removes it. Dismissal lasts this page. */
  announce(
    text: string | null,
    onClick?: () => void,
    avatarUrl?: string | null,
    card?: AnnouncementCard,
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

const MESSENGER_ICON = svgIcon(22, "chat");

function safeIconUrl(raw: string | null | undefined): string | null {
  const s = raw?.trim();
  if (!s) return null;
  if (s.startsWith("/")) return /^\/[^/\\]/.test(s) ? s : null;
  const u = parseHttp(s);
  return u &&
    (u.protocol === "https:" ||
      u.hostname === "localhost" ||
      u.hostname === "127.0.0.1")
    ? u.href
    : null;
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

declare const process: { env: { QUILLS_BROWSER_IIFE?: string } };

export function createLauncher(opts: LauncherOptions): LauncherHandle {
  ensureStyles(opts.placement);
  const doc = document;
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
    card?: AnnouncementCard;
  } | null = null;
  let localDismissed = false;
  const contained =
    process.env.QUILLS_BROWSER_IIFE !== "true" && Boolean(opts.root);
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

  const mk = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    css = "",
    cls = "",
    text = "",
  ) => {
    const n = doc.createElement(tag);
    if (tag === "button") (n as HTMLButtonElement).type = "button";
    if (cls) n.className = cls;
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  };
  const mkImg = (css = "") => {
    const i = mk("img", css);
    i.alt = "";
    i.referrerPolicy = "no-referrer";
    return i;
  };
  const attr = (n: Element, k: string, v: string) => n.setAttribute(k, v);
  const on = (
    t: EventTarget,
    e: string,
    fn: EventListenerOrEventListenerObject,
    o: AddEventListenerOptions = listen,
  ) => t.addEventListener(e, fn, o);
  const showEl = (n: HTMLElement, visible: boolean, display = "flex") => {
    n.style.display = visible ? display : "none";
  };
  const side = opts.placement === "left" ? "left" : "right";
  const pos = `position:${contained ? "absolute" : "fixed"}`;
  const btn = mk(
    "button",
    `${pos};bottom:${bottom}px;${side}:${edge};display:flex;width:40px;height:40px;border-radius:50%;background-color:${DEFAULT_BG};color:${DEFAULT_FG};opacity:0`,
    "quackback-launcher",
  );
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
  const badge = mk("span", "display:none");
  attr(badge, "aria-hidden", "true");
  btn.appendChild(badge);

  const renderBadge = () => {
    badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    showEl(badge, unreadCount > 0 && !isOpen);
    syncAriaLabel();
  };

  // Proactive greeting bubble / rich release card — WCAG 2.2 AA: role="status", dismissible via >=24px button & Escape.
  const bubble = mk(
    "div",
    `${pos};bottom:${bottom + 64}px;${side}:${edge};display:none`,
    "quackback-greeting quackback-bubble",
  );
  attr(bubble, "role", "status");
  attr(bubble, "aria-live", "polite");
  const bubbleText = mk("button");
  const openAnnouncement = () => {
    const open = announcement?.onClick;
    if (!open) return opts.onClick();
    announcement = null;
    renderGreeting();
    open();
  };
  on(bubbleText, "click", openAnnouncement);

  // WCAG 2.5.8 target size >= 24x24px (28x28) and >= 4.5:1 contrast.
  const bubbleClose = mk("button", "width:28px;height:28px");
  attr(bubbleClose, "aria-label", copy.dismiss);
  bubbleClose.innerHTML = svgIcon(12, "close");
  const avatar = mkImg(
    "order:-1;width:28px;height:28px;border-radius:50%;object-fit:cover;display:none",
  );
  on(avatar, "error", () => showEl(avatar, false));
  const setA = (n: Element, k: string, v: string | null) =>
    v ? attr(n, k, v) : n.removeAttribute(k);
  const fillCard = (c: AnnouncementCard) => {
    bubbleText.replaceChildren();
    const cover = safeIconUrl(c.coverImageUrl);
    if (cover) {
      const img = mkImg();
      img.onerror = () => img.remove();
      img.src = cover;
      bubbleText.appendChild(img);
    }
    const pill = mk("em");
    pill.append(
      mk("i", c.categoryColor ? `background:${c.categoryColor}` : ""),
      c.categoryName ||
        copy.newUpdate.split("{")[0]!.trim().slice(0, -1).trim() ||
        "New",
    );
    const cta = mk("span", "", "", c.cta || "Read more");
    attr(cta, "aria-hidden", "true");
    const scrim = mk("span");
    scrim.append(
      pill,
      mk("b", "", "", c.title),
      ...(c.excerpt ? [mk("small", "", "", c.excerpt)] : []),
      cta,
    );
    bubbleText.appendChild(scrim);
  };
  const renderGreeting = () => {
    const card = announcement?.card;
    bubble.classList.toggle("quackback-card", Boolean(card));
    attr(bubble, "role", card ? "region" : "status");
    setA(bubble, "aria-label", card ? card.title : null);
    setA(bubble, "aria-live", card ? null : "polite");
    if (card) {
      showEl(avatar, false);
      fillCard(card);
    } else {
      if (!announcement) showEl(avatar, false);
      bubbleText.textContent = announcement?.text ?? greetingText ?? "";
    }
    showEl(
      bubble,
      !isHidden &&
        !isOpen &&
        (!!announcement || (!!greetingText && !greetingDismissed())),
    );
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
  on(bubbleClose, "click", dismissGreeting);
  on(bubble, "keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape") {
      event.stopPropagation();
      dismissGreeting();
      btn.focus();
    }
  });
  // Keep bubbleText first and bubbleClose last for existing DOM contracts.
  bubble.append(bubbleText, avatar, bubbleClose);
  const mount = (contained ? opts.root : null) ?? doc.body;
  mount.appendChild(bubble);

  on(btn, "click", opts.onClick);
  if (opts.onIntent) {
    const fireIntent = () => opts.onIntent?.();
    const once = { ...listen, once: true };
    on(btn, "pointerenter", fireIntent, once);
    on(btn, "focus", fireIntent, once);
  }

  // WCAG 1.4.10 / 1.4.13 / 2.4.11: never cover focused host form fields or visible validation errors (#317).
  let occlusionRaf = 0;
  if (!contained) {
    const occ = "quackback-occluded";
    const checkOcclusion = (
      target?: EventTarget | null,
      ignoreActiveElement = false,
    ) => {
      const active = doc.activeElement;
      const el =
        target instanceof Element
          ? target
          : ignoreActiveElement
            ? null
            : active;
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
      for (const err of doc.querySelectorAll(
        '[aria-invalid="true"],[role="alert"]',
      )) {
        test(err);
        if (hideBtn && hideBubble) break;
      }
      const nextHideBtn = hideBtn && !btn.contains(active);
      const nextHideBubble = hideBubble && !bubble.contains(active);
      btn.classList.toggle(occ, nextHideBtn);
      bubble.classList.toggle(occ, nextHideBubble);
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
    on(doc, "focusin", (e) => checkOcclusion(e.target), passive);
    on(
      doc,
      "focusout",
      (e) => {
        const next = (e as FocusEvent).relatedTarget;
        checkOcclusion(next, !(next instanceof Element));
      },
      passive,
    );
    on(window, "scroll", schedule, { ...passive, capture: true });
    on(window, "resize", schedule, passive);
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
    announce(text, onClick, avatarUrl, card) {
      const url = safeIconUrl(avatarUrl);
      showEl(avatar, Boolean(url && !card), "block");
      if (url) avatar.src = url;
      else avatar.removeAttribute("src");
      announcement =
        text && onClick
          ? { text, onClick, once: avatarUrl !== undefined, card }
          : null;
      renderGreeting();
    },
    setLabel(text) {
      labelText = text?.trim() ?? "";
      const show = labelText.length > 0;
      labelSpan.textContent = labelText;
      showEl(labelSpan, show, "block");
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
      const img = mkImg(
        "width:22px;height:22px;object-fit:contain;border-radius:4px;display:block",
      );
      attr(img, "aria-hidden", "true");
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
      if (announcement?.card) renderGreeting();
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
      showEl(btn, !hidden);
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
