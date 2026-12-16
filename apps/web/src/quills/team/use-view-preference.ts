import { useState } from "react";
import { useTeamRuntime } from "./runtime";

/** Only non-sensitive presentation choices live here. A blocked storage API leaves them in memory. */
export function useViewPreference(key: string) {
  const { viewer, workspaceId } = useTeamRuntime();
  const storageKey = JSON.stringify([
    "quills.view",
    workspaceId,
    viewer.id,
    key,
  ]);
  function read() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }
  const [saved, setSaved] = useState(() => ({ storageKey, value: read() }));
  if (saved.storageKey !== storageKey) setSaved({ storageKey, value: read() });
  return [
    saved.storageKey === storageKey ? saved.value : null,
    (value: string | null) => {
      setSaved({ storageKey, value });
      try {
        if (value === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, value);
      } catch {
        return;
      }
    },
  ] as const;
}
