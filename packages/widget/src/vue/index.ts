import Quills, { type InitOptions, type WidgetState } from "../index.js";

/** Vue 3 / Nuxt injection key (`inject(QUILLS_INJECTION_KEY)`). */
export const QUILLS_INJECTION_KEY = Symbol.for("quills.widget");

export interface VueAppLike {
  config?: { globalProperties?: Record<string, unknown> };
  provide?: (key: symbol | string, value: unknown) => void;
  directive?: (
    name: string,
    directive: {
      mounted?: (el: HTMLElement, binding: { value: InitOptions }) => void;
      updated?: (el: HTMLElement, binding: { value: InitOptions }) => void;
      unmounted?: () => void;
    },
  ) => void;
}

/**
 * Vue 3 & Nuxt 3/4 plugin: registers `$quills`, provides `QUILLS_INJECTION_KEY`, registers the
 * `v-quills-support` directive for inline mounting, and optionally boots on client install.
 */
export const QuillsVuePlugin = {
  install(app: VueAppLike, options?: InitOptions): void {
    if (app.config?.globalProperties) {
      app.config.globalProperties.$quills = Quills;
    }
    app.provide?.(QUILLS_INJECTION_KEY, Quills);
    app.directive?.("quills-support", {
      mounted(el, binding) {
        Quills.init({
          mode: "support",
          initialView: "chat",
          ...binding.value,
          container: el,
        });
      },
      updated(_el, binding) {
        if (binding.value.theme) Quills.setTheme(binding.value.theme);
        if (binding.value.locale) Quills.setLocale(binding.value.locale);
        if (binding.value.tracking !== undefined) {
          Quills.tracking(binding.value.tracking);
        }
      },
      unmounted() {
        Quills.destroy();
      },
    });
    if (options && typeof window !== "undefined") {
      Quills.init(options);
    }
  },
};

/**
 * Subscribes to widget state updates for Vue `ref` / `shallowRef` composables:
 * `const stop = subscribeQuillsState((s) => (state.value = s))`.
 */
export function subscribeQuillsState(
  listener: (state: WidgetState) => void,
): () => void {
  listener(Quills.getState());
  return Quills.on("statechange", listener);
}

export { Quills };
export type { InitOptions, WidgetState };
