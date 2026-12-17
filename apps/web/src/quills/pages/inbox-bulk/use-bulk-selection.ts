import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "../../ui/upstream";
import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { useBulkUpdate } from "./use-bulk-update";
import { bulkLimit, toggleSelection } from "./selection";
import type { BulkAction, BulkMenu, BulkRow, ListKind } from "./bulk-types";

export function useBulkSelection(
  kind: ListKind,
  rows: readonly BulkRow[],
  active?: string | null,
) {
  const { t } = useTranslation("quills");
  const { canDelete, pending, update } = useBulkUpdate(kind);
  const {
    clear,
    selected,
    toggle,
    toggleAll,
    setPicked,
    setAnchor,
    menu,
    show,
  } = useSelectedRows(rows, active, pending);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const run = async (action: BulkAction) => {
    show(null);
    try {
      const failures = await update([...selected], action);
      const failed = failures.map((failure) => failure.id);
      setFailedIds(failed);
      setPicked(failed);
      setAnchor(null);
      const message = t("team-conversations.bulk.summary", {
        done: selected.size - failed.length,
        failed: failed.length,
      });
      if (failed.length) toast.error(message);
      else toast.success(message);
    } catch {
      toast.error(t("team-conversations.bulk.error"));
    }
  };
  return {
    failedIds,
    selected,
    menu,
    show,
    clear,
    toggle,
    toggleAll,
    run,
    canDelete,
    pending,
  };
}

function useSelectedRows(
  rows: readonly BulkRow[],
  active: string | null | undefined,
  pending: boolean,
) {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [menu, show] = useState<BulkMenu | null>(null);
  const ids = rows.map((row) => row.id);
  const selected = new Set(picked.filter((id) => ids.includes(id)));
  if (selected.size !== picked.length) setPicked([...selected]);
  const clear = () => {
    setPicked([]);
    setAnchor(null);
    show(null);
  };
  const toggle = (id: string, shift: boolean) => {
    if (pending) return;
    setPicked(toggleSelection(ids, [...selected], id, shift ? anchor : null));
    setAnchor(id);
  };
  const toggleAll = () => {
    if (selected.size) clear();
    else setPicked(ids.slice(0, bulkLimit));
  };
  const extend = (direction: 1 | -1) => {
    const start = anchor ?? active;
    if (!start) return;
    const index = ids.indexOf(start);
    const next = ids[index + direction];
    if (index < 0 || !next) return;
    setPicked([...new Set([...selected, start, next])].slice(0, bulkLimit));
    setAnchor(next);
  };
  useKeyShortcuts(
    {
      "shift+arrowup": () => extend(-1),
      "shift+arrowdown": () => extend(1),
      x: active ? () => toggle(active, false) : undefined,
      escape: selected.size ? clear : undefined,
    },
    !pending && !menu,
    {
      x: "team-conversations.keys.toggle",
      escape: "team-conversations.keys.clear",
      "shift+arrowup": "team-conversations.keys.up",
      "shift+arrowdown": "team-conversations.keys.down",
    },
  );
  return {
    clear,
    selected,
    toggle,
    toggleAll,
    setPicked,
    setAnchor,
    menu,
    show,
  };
}
