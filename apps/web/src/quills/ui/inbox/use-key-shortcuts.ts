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
export function useKeyShortcuts(handlers: KeyHandlers, enabled = true) {
  const { t } = useTranslation("quills");
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  const keys = Object.keys(handlers)
    .filter((key) => handlers[key])
    .join(" ");
  useEffect(() => {
    if (!enabled || !keys) return;
    const titles: Record<string, string> = {
      h: t("team-conversations.snooze"),
      x: t("team-conversations.keys.toggle"),
      j: t("team-conversations.keys.next"),
      k: t("team-conversations.keys.previous"),
    };
    const release = keys.split(" ").map((key) => {
      const binding = parseBinding(key);
      const isChord = Boolean(
        binding[0]?.mod || binding[0]?.ctrl || binding[0]?.alt,
      );
      return shortcutRegistry.register({
        ...(titles[key]
          ? {
              id: "quills-inbox-" + key,
              listing: {
                category: "inbox" as const,
                label: titles[key],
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
  }, [enabled, keys, t]);
}
