import { arrayMove } from "@dnd-kit/sortable";

export function dropOrder(ids: string[], from: string, to: string) {
  const source = ids.indexOf(from);
  const target = ids.indexOf(to);
  if (source < 0 || target < 0 || source === target) return null;
  return arrayMove(ids, source, target);
}

/** Move each selected group past its nearest unselected neighbor, preserving
 * the order both inside and outside the selection. */
export function shiftOrder(
  ids: string[],
  selected: ReadonlySet<string>,
  direction: 1 | -1,
) {
  const order = ids.slice();
  let changed = false;
  for (
    let i = direction === 1 ? order.length - 2 : 1;
    i >= 0 && i < order.length;
    i -= direction
  ) {
    const next = i + direction;
    if (selected.has(order[i]) && !selected.has(order[next])) {
      [order[i], order[next]] = [order[next], order[i]];
      changed = true;
    }
  }
  return changed ? order : null;
}
