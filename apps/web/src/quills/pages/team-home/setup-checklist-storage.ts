import { useCallback, useEffect, useState } from "react";

const dismissedKey = (workspaceId: string, viewerId: string) =>
  `quills.setup-checklist.dismissed.${workspaceId}.${viewerId}`;

function readFlag(storageKey: string): boolean {
  try {
    return window.localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

function writeFlag(storageKey: string): boolean {
  try {
    window.localStorage.setItem(storageKey, "1");
    return true;
  } catch {
    return false;
  }
}

/** Whether this viewer dismissed the support setup checklist for this workspace. */
export function readSetupDismissed(
  workspaceId: string,
  viewerId: string,
): boolean {
  return readFlag(dismissedKey(workspaceId, viewerId));
}

/** Per-viewer dismissed state for the team-home support setup checklist. */
export function useSetupChecklistDismissed(
  workspaceId: string,
  viewerId: string,
) {
  const [dismissed, setDismissed] = useState(() =>
    readSetupDismissed(workspaceId, viewerId),
  );
  useEffect(() => {
    setDismissed(readSetupDismissed(workspaceId, viewerId));
  }, [workspaceId, viewerId]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    writeFlag(dismissedKey(workspaceId, viewerId));
  }, [workspaceId, viewerId]);

  return [dismissed, dismiss] as const;
}
