export const bulkLimit = 100;
export function toggleSelection(
  ids: readonly string[],
  selected: readonly string[],
  id: string,
  anchor: string | null,
) {
  const at = ids.indexOf(id);
  if (at < 0) return selected;
  const start = anchor ? ids.indexOf(anchor) : -1;
  const range =
    start < 0 ? [id] : ids.slice(Math.min(start, at), Math.max(start, at) + 1);
  const next = new Set(selected);
  const remove = next.has(id);
  for (const key of range) {
    if (remove) next.delete(key);
    else if (next.size < bulkLimit) next.add(key);
  }
  return [...next];
}
