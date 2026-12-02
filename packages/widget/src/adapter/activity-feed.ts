import type { RequestActivity } from "../ui/types.js";

export type Feed = { items: RequestActivity[]; unreadCount: number };

/** `?boardIds=…` for a non-empty board scope, else nothing. */
export const boardQuery = (ids?: readonly string[] | null) =>
  ids?.length ? `?boardIds=${encodeURIComponent(ids.join(","))}` : "";

/** A stable effect key: `undefined` is unscoped, `null` is still loading, else the board IDs. */
export const boardScopeKey = (ids?: readonly string[] | null) =>
  ids === undefined ? "unscoped" : ids === null ? "loading" : ids.join(",");

/** The feed after the API marked `id` read, with the authoritative unread count. */
export const withRead = (
  feed: Feed,
  id: string,
  result: { item: RequestActivity; unreadCount: number },
): Feed => ({
  items: feed.items.map((item) => (item.id === id ? result.item : item)),
  unreadCount: result.unreadCount,
});
