// Run events and preview actions have no ID and can repeat within the same result.
export function keyedItems<T extends object>(items: readonly T[]) {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const id = JSON.stringify(item);
    const occurrence = seen.get(id) ?? 0;
    seen.set(id, occurrence + 1);
    return { item, key: id + "-" + occurrence };
  });
}
