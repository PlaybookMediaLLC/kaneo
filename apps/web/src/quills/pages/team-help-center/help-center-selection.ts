import { useCallback, useState } from "react";

/** Toggles a single ID in a selection set. */
export function toggleSelection(
  current: ReadonlySet<string>,
  id: string,
): Set<string> {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Selects all IDs inclusively between `anchorId` and `targetId` in display order. */
export function selectRange(
  current: ReadonlySet<string>,
  orderedIds: readonly string[],
  anchorId: string | null,
  targetId: string,
): Set<string> {
  const targetIndex = orderedIds.indexOf(targetId);
  if (targetIndex === -1) return new Set(current);
  const anchorIndex = anchorId ? orderedIds.indexOf(anchorId) : -1;
  if (anchorIndex === -1) return toggleSelection(current, targetId);
  const start = Math.min(anchorIndex, targetIndex);
  const end = Math.max(anchorIndex, targetIndex);
  const next = new Set(current);
  for (let index = start; index <= end; index += 1) {
    const id = orderedIds[index];
    if (id !== undefined) next.add(id);
  }
  return next;
}

/** Multi-select hook supporting single toggle (`X`) and range select (`Shift+X` / `Shift+Click`). */
export function useArticleSelection(orderedIds: readonly string[]) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [anchor, setAnchor] = useState<string | null>(null);

  const toggle = useCallback(
    (id: string, shift = false) => {
      setSelected((current) =>
        shift
          ? selectRange(current, orderedIds, anchor, id)
          : toggleSelection(current, id),
      );
      setAnchor(id);
    },
    [anchor, orderedIds],
  );

  const clear = useCallback(() => {
    setSelected(new Set());
    setAnchor(null);
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(orderedIds));
    setAnchor(orderedIds[0] ?? null);
  }, [orderedIds]);

  // Keep only IDs still present in the current list so stale IDs cannot be acted on.
  const visibleSelected = new Set(
    [...selected].filter((id) => orderedIds.includes(id)),
  );

  return { selected: visibleSelected, toggle, clear, selectAll };
}
