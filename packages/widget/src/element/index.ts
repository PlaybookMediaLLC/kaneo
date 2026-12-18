import Quills from "../index.js";
import type { EventName, InitOptions, WidgetMode } from "../types.js";

const FORWARDED_EVENTS: readonly EventName[] = [
  "ready",
  "open",
  "close",
  "unread",
  "identify",
  "statechange",
  "conversation:started",
  "message:sent",
  "agent:handoff",
  "error",
];

const OBSERVED_ATTRIBUTES = [
  "instance-url",
  "workspace",
  "product",
  "base-url",
  "mode",
  "initial-view",
  "theme",
  "locale",
  "placement",
  "inline",
  "sso-token",
  "tracking",
  "fallback-email",
  "launcher",
] as const;

function parseBoolAttr(raw: string | null): boolean | undefined {
  if (raw === null) return undefined;
  if (raw === "" || raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  return undefined;
}

function applyLiveAttribute(name: string, newValue: string | null): boolean {
  if (name === "theme") {
    if (newValue === "auto" || newValue === "light" || newValue === "dark") {
      Quills.setTheme(newValue);
    }
    return true;
  }
  if (name === "locale") {
    if (newValue) Quills.setLocale(newValue);
    return true;
  }
  if (name === "sso-token") {
    void Quills.identify(newValue ? { ssoToken: newValue } : undefined);
    return true;
  }
  if (name === "tracking") {
    const parsed = parseBoolAttr(newValue);
    if (parsed !== undefined) Quills.tracking(parsed);
    return true;
  }
  return false;
}

function parseLauncherAttr(
  raw: string | null,
): InitOptions["launcher"] | undefined {
  if (raw === "false") return false;
  if (raw && raw !== "true") return { selector: raw };
  return undefined;
}

const STRING_ATTRS: ReadonlyArray<readonly [string, string]> = [
  ["instance-url", "instanceUrl"],
  ["workspace", "workspace"],
  ["product", "product"],
  ["base-url", "baseUrl"],
  ["initial-view", "initialView"],
  ["theme", "theme"],
  ["placement", "placement"],
  ["locale", "locale"],
  ["fallback-email", "fallbackEmail"],
];

function applyExtraElementAttrs(
  el: HTMLElement,
  opts: Record<string, unknown>,
  inline: boolean,
): void {
  const tracking = parseBoolAttr(el.getAttribute("tracking"));
  if (tracking !== undefined) opts.tracking = tracking;
  const launcher = parseLauncherAttr(el.getAttribute("launcher"));
  if (launcher !== undefined) opts.launcher = launcher;
  if (inline) opts.container = el;
  const ssoToken = el.getAttribute("sso-token");
  if (ssoToken) opts.identity = { ssoToken };
}

function readElementOptions(
  el: HTMLElement,
  defaultMode: WidgetMode,
): InitOptions | null {
  const hasEndpoint =
    Boolean(el.getAttribute("base-url")) ||
    (Boolean(el.getAttribute("instance-url")) &&
      Boolean(el.getAttribute("workspace")));
  if (!hasEndpoint) return null;

  const inline = parseBoolAttr(el.getAttribute("inline")) === true;
  if (inline && !el.style.minHeight) {
    el.style.display = "block";
    el.style.minHeight = "560px";
  }
  const mode = (el.getAttribute("mode") as WidgetMode | null) ?? defaultMode;
  const opts: Record<string, unknown> = { mode };
  for (const [attr, key] of STRING_ATTRS) {
    const val = el.getAttribute(attr);
    if (val) opts[key] = val;
  }
  if (!opts.initialView && mode === "support") opts.initialView = "chat";
  applyExtraElementAttrs(el, opts, inline);
  return opts as unknown as InitOptions;
}

function forwardElementEvents(el: HTMLElement): Array<() => void> {
  return FORWARDED_EVENTS.map((name) => {
    const eventName = `quills-${name.replace(/:/g, "-")}`;
    return Quills.on(name, (detail) => {
      el.dispatchEvent(
        new CustomEvent(eventName, { detail, bubbles: true, composed: true }),
      );
    });
  });
}

function createElementClass(defaultMode: WidgetMode) {
  return class QuillsElement extends HTMLElement {
    static get observedAttributes() {
      return OBSERVED_ATTRIBUTES;
    }

    private unsubs: Array<() => void> = [];
    private mounted = false;

    connectedCallback(): void {
      this.mountWidget();
    }

    disconnectedCallback(): void {
      this.teardown();
    }

    attributeChangedCallback(
      name: string,
      oldValue: string | null,
      newValue: string | null,
    ): void {
      if (!this.isConnected || oldValue === newValue) return;
      if (this.mounted && applyLiveAttribute(name, newValue)) return;
      this.mountWidget();
    }

    private mountWidget(): void {
      this.teardown();
      const options = readElementOptions(this, defaultMode);
      if (!options) return;
      this.unsubs = forwardElementEvents(this);
      Quills.init(options);
      this.mounted = true;
    }

    private teardown(): void {
      for (const unsub of this.unsubs) unsub();
      this.unsubs = [];
      if (this.mounted) {
        this.mounted = false;
        Quills.destroy();
      }
    }
  };
}

/**
 * Registers `<quills-support>` (support-agent-first) and `<quills-widget>` (full suite)
 * standard Web Components. Safe to call in SSR (no-op) and idempotent across re-imports.
 * Works natively in Angular, Astro, Lit, Qwik, HTMX, Rails, Django, Laravel, and plain HTML.
 */
export function registerQuillsElements(): void {
  if (
    typeof customElements === "undefined" ||
    typeof HTMLElement === "undefined"
  )
    return;
  if (!customElements.get("quills-support")) {
    customElements.define("quills-support", createElementClass("support"));
  }
  if (!customElements.get("quills-widget")) {
    customElements.define("quills-widget", createElementClass("full"));
  }
}

registerQuillsElements();

export { Quills };
