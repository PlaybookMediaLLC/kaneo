import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { parseBinding, shortcutRegistry } from "../upstream";

/** Handlers by key, such as `{ j: next, arrowdown: next }`. A missing handler binds nothing. */
export type KeyHandlers = Record<string, (() => void) | undefined>;

/**
 * Binds keys through Kaneo's shortcut registry. Single-key bindings are suppressed inside text
 * fields, dialogs, menus, and focused controls; modifier chords (such as `mod+s` or `mod+k`)
 * remain active inside inputs so editor save and command palette work while typing.
 */
export function useKeyShortcuts(
  handlers: KeyHandlers,
  enabled = true,
  labels?: Readonly<Record<string, string>>,
) {
  const { t } = useTranslation("quills");
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  const bindings = JSON.stringify(
    Object.keys(handlers)
      .filter((key) => handlers[key])
      .map((key) => [key, labels?.[key]]),
  );
  useEffect(() => {
    if (!enabled) return;
    const entries: [string, string | null][] = JSON.parse(bindings);
    const release = entries.map(([key, label]) => {
      const binding = parseBinding(key);
      const isChord = Boolean(
        binding[0]?.mod || binding[0]?.ctrl || binding[0]?.alt,
      );
      return shortcutRegistry.register({
        ...(label
          ? {
              id: "quills-inbox-" + key,
              listing: {
                category: "inbox" as const,
                label: t(label),
                keys: [key.toUpperCase()],
              },
            }
          : {}),
        bindings: [binding],
        scope: "view",
        allowInInput: isChord,
        handler: () => latest.current[key]?.(),
      });
    });
    return () => {
      for (const unregister of release) unregister();
    };
  }, [enabled, bindings, t]);
}
