import Quills, { type InitOptions, type WidgetState } from "../index.js";

export interface SvelteActionReturn<T> {
  update?: (next: T) => void;
  destroy?: () => void;
}

export interface QuillsSvelteOptions extends Omit<InitOptions, "container"> {
  /** Mount inline inside the element carrying `use:quillsSupport` (default false = floating). */
  inline?: boolean;
  /** Current SvelteKit pathname (`$page.url.pathname`) synced to support context. */
  pathname?: string;
}

function hasStructuralChange(
  next: QuillsSvelteOptions,
  current: QuillsSvelteOptions,
): boolean {
  return (
    next.instanceUrl !== current.instanceUrl ||
    next.workspace !== current.workspace ||
    next.product !== current.product ||
    next.baseUrl !== current.baseUrl ||
    next.inline !== current.inline ||
    next.mode !== current.mode
  );
}

function syncLiveOptions(
  next: QuillsSvelteOptions,
  current: QuillsSvelteOptions,
): void {
  if (next.theme && next.theme !== current.theme) Quills.setTheme(next.theme);
  if (next.locale && next.locale !== current.locale)
    Quills.setLocale(next.locale);
  if (next.tracking !== undefined && next.tracking !== current.tracking)
    Quills.tracking(next.tracking);
  if (next.pathname && next.pathname !== current.pathname)
    Quills.setPageContext({ pathname: next.pathname });
  if (JSON.stringify(next.identity) !== JSON.stringify(current.identity)) {
    void Quills.identify(next.identity);
  }
}

/**
 * Native Svelte 4 & 5 action (`<div use:quillsSupport={{ instanceUrl, workspace }} />`).
 * Zero Svelte runtime imports required; automatically cleans up on unmount.
 */
export function quillsSupport(
  node: HTMLElement,
  options: QuillsSvelteOptions,
): SvelteActionReturn<QuillsSvelteOptions> {
  let current = options;
  const boot = (opts: QuillsSvelteOptions) => {
    const { inline, pathname, ...init } = opts;
    Quills.init({
      mode: "support",
      initialView: "chat",
      ...init,
      ...(inline ? { container: node } : {}),
    });
    if (pathname) Quills.setPageContext({ pathname });
  };

  boot(options);

  return {
    update(next) {
      if (hasStructuralChange(next, current)) {
        current = next;
        boot(next);
        return;
      }
      syncLiveOptions(next, current);
      current = next;
    },
    destroy() {
      Quills.destroy();
    },
  };
}

/**
 * Svelte Readable Store conforming to the Svelte store contract (`$quillsState.unreadCount`).
 */
export const quillsState = {
  subscribe(run: (value: WidgetState) => void): () => void {
    run(Quills.getState());
    return Quills.on("statechange", run);
  },
};

export { Quills };
export type { InitOptions, WidgetState };
