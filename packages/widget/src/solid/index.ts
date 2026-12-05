import Quills, { type InitOptions, type WidgetState } from "../index.js";

export interface QuillsSolidOptions extends Omit<InitOptions, "container"> {
  /** Render inline inside the host element instead of floating. */
  inline?: boolean;
  pathname?: string;
}

/**
 * SolidJS / SolidStart helper for initializing the Quills Support Agent inside `onMount`
 * (or a `use:quillsSupport` directive) and returning an `onCleanup` disposer.
 */
export function mountQuillsSupport(
  options: QuillsSolidOptions,
  element?: HTMLElement | null,
): () => void {
  const { inline, pathname, ...init } = options;
  Quills.init({
    mode: "support",
    initialView: "chat",
    ...init,
    ...(inline && element ? { container: element } : {}),
  });
  if (pathname) Quills.setPageContext({ pathname });
  return () => Quills.destroy();
}

/** Subscribe to reactive widget state changes for Solid `createSignal` / `onCleanup`. */
export function subscribeQuillsState(
  setState: (state: WidgetState) => void,
): () => void {
  setState(Quills.getState());
  return Quills.on("statechange", setState);
}

export { Quills };
export type { InitOptions, WidgetState };
