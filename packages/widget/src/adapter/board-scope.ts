import type { WidgetBoard } from "./load.js";

/** The board has this ID, or this slug in any letter case. */
export const matchesBoardRef = (item: WidgetBoard, ref: string) =>
  item.id === ref || item.slug.toLowerCase() === ref.toLowerCase();

/** The boards inside the init `allowedBoards` scope; all of them when there is no scope. */
export const scopeBoards = (
  items: WidgetBoard[],
  allowedBoards?: readonly string[],
) =>
  allowedBoards?.length
    ? items.filter((item) =>
        allowedBoards.some((ref) => matchesBoardRef(item, ref)),
      )
    : items;

/**
 * The board a new post goes to: the init board, else the first that takes the visitor's posts,
 * as the API picks it. With a board scope, posting needs a target inside it.
 */
export function submitTarget(
  boards: readonly WidgetBoard[],
  boardId: string | undefined,
  allowedBoards?: readonly string[],
) {
  const target =
    boards.find((item) => item.id === boardId && item.canSubmit) ??
    boards.find((item) => item.canSubmit);
  return {
    target,
    feedbackFields: target?.fields ?? [],
    canSubmitInScope: !allowedBoards?.length || Boolean(target),
  };
}
