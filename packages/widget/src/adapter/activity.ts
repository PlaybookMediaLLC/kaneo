import { useEffect, useState } from "react";
import type { Api } from "./api.js";
import type { RequestActivity } from "../ui/types.js";
import {
  boardQuery,
  boardScopeKey,
  withRead,
  type Feed,
} from "./activity-feed.js";

interface Options {
  api: Api;
  session: number | null;
  identified: boolean;
  active: boolean;
  onUnread: (count: number) => void;
  scopedBoardIds?: readonly string[] | null;
}

/**
 * The identified visitor's activity on requests they follow (RFC 0005), read once for each session
 * after the panel opens. `onUnread` hears the unread count for the launcher badge. A failed read
 * shows no activity button.
 */
export function useWidgetActivity({
  api,
  session,
  identified,
  active,
  onUnread,
  scopedBoardIds,
}: Options) {
  const [feed, setFeed] = useState<{ session: number; feed: Feed } | null>(
    null,
  );
  const scopeKey = boardScopeKey(scopedBoardIds);
  useEffect(() => {
    if (session === null || !identified || !active) return;
    // Wait until allowedBoards resolves so we never leak unscoped activity.
    if (scopedBoardIds === null) return;
    if (scopedBoardIds && scopedBoardIds.length === 0) {
      setFeed({ session, feed: { items: [], unreadCount: 0 } });
      onUnread(0);
      return;
    }
    const controller = new AbortController();
    api
      .request<Feed>(
        "GET",
        `/widget/activity${boardQuery(scopedBoardIds)}`,
        undefined,
        controller.signal,
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        setFeed({ session, feed: result });
        onUnread(result.unreadCount);
      })
      .catch(() => {});
    return () => controller.abort();
    // onUnread posts to the SDK; a new function each render must not reload the feed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, session, identified, active, scopeKey]);
  const current = feed?.session === session ? feed.feed : null;
  if (!current || !identified) return {};
  const readQs = boardQuery(scopedBoardIds);
  return {
    activities: current.items,
    /** Resolves after the API confirms, with the authoritative unread count. */
    onReadActivity: async (id: string) => {
      const result = await api.request<{
        item: RequestActivity;
        unreadCount: number;
      }>("PUT", `/widget/activity/${encodeURIComponent(id)}/read${readQs}`);
      setFeed((value) =>
        value?.session === session
          ? { session, feed: withRead(value.feed, id, result) }
          : value,
      );
      onUnread(result.unreadCount);
    },
  };
}
