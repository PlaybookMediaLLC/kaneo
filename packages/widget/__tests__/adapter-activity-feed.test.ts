import { describe, expect, it } from "vite-plus/test";
import {
  boardQuery,
  boardScopeKey,
  withRead,
  type Feed,
} from "../src/adapter/activity-feed";
import type { RequestActivity } from "../src/ui/types";

describe("activity feed helpers", () => {
  it("adds a board query only for a non-empty scope", () => {
    expect(boardQuery(undefined)).toBe("");
    expect(boardQuery(null)).toBe("");
    expect(boardQuery([])).toBe("");
    expect(boardQuery(["a", "b c"])).toBe("?boardIds=a%2Cb%20c");
  });

  it("keys unscoped, loading and resolved scopes apart", () => {
    expect(boardScopeKey(undefined)).toBe("unscoped");
    expect(boardScopeKey(null)).toBe("loading");
    expect(boardScopeKey([])).toBe("");
    expect(boardScopeKey(["a", "b"])).toBe("a,b");
  });

  it("replaces only the read item and takes the API's unread count", () => {
    const item = (id: string, unread: boolean): RequestActivity => ({
      id,
      postId: "p",
      title: "t",
      kind: "reply",
      summary: "s",
      createdAt: "2026-01-01T00:00:00Z",
      unread,
    });
    const [a, b, readA] = [item("a", true), item("b", true), item("a", false)];
    const feed: Feed = { items: [a, b], unreadCount: 2 };
    expect(withRead(feed, "a", { item: readA, unreadCount: 1 })).toEqual({
      items: [readA, b],
      unreadCount: 1,
    });
  });
});
