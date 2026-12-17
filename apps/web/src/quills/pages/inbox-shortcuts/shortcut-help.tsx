import { useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogPanel,
  DialogPopup,
  Input,
  Kbd,
  shortcutRegistry,
} from "../../ui/upstream";
export function ShortcutHelp({ dismiss }: { dismiss: () => void }) {
  const { t } = useTranslation("quills");
  const [query, setQuery] = useState("");
  const entries = useSyncExternalStore(
    shortcutRegistry.subscribe,
    shortcutRegistry.getListed,
  );
  const results = entries.filter(
    (entry) =>
      entry.id.startsWith("quills-inbox-") &&
      [entry.label, ...entry.keys]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <DialogPopup instant>
        <DialogHeader>
          <DialogTitle>{t("team-conversations.keys.help")}</DialogTitle>
        </DialogHeader>
        <DialogPanel>
          <Input
            autoFocus
            value={query}
            aria-label={t("team-conversations.keys.search")}
            placeholder={t("team-conversations.keys.search")}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="mt-3 divide-y">
            {results.map((result) => (
              <li
                key={result.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                {result.label}
                <Kbd>{result.keys.join(" ")}</Kbd>
              </li>
            ))}
          </ul>
          {!results.length && <p role="status">{t("inbox.noResults")}</p>}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
