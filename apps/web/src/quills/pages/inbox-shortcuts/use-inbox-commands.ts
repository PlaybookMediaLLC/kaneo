import { useEffect, useLayoutEffect, useRef } from "react";
import {
  parseBinding,
  shortcutRegistry,
  useCommandPaletteStore,
} from "../../ui/upstream";

export type InboxCommand = { key: string; label: string; run: () => void };

export function useInboxCommands(items: InboxCommand[]) {
  const current = useRef(items);
  useLayoutEffect(() => {
    current.current = items;
  });
  const signature = JSON.stringify(
    items.map(({ key, label }) => ({ key, label })),
  );
  useEffect(() => {
    const commands = current.current.map(({ key, label }) => ({
      value: "quills-inbox-" + key,
      label,
      shortcut: key.toUpperCase(),
      onRun: () => current.current.find((item) => item.key === key)?.run(),
    }));
    const dispose = commands.map((command) =>
      shortcutRegistry.register({
        id: command.value,
        scope: "view",
        bindings: [parseBinding(command.shortcut)],
        listing: {
          label: command.label,
          keys: [command.shortcut],
          category: "inbox",
        },
        handler: command.onRun,
      }),
    );
    useCommandPaletteStore.setState({ inboxCommands: commands });
    return () => {
      for (const release of dispose) release();
      if (useCommandPaletteStore.getState().inboxCommands === commands)
        useCommandPaletteStore.setState({ inboxCommands: undefined });
    };
  }, [signature]);
}
