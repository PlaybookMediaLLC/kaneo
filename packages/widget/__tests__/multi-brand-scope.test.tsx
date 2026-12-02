import { describe, expect, it, vi } from "vite-plus/test";
import { renderHook, waitFor } from "@testing-library/react";
import { initOptionsSchema } from "../src/core/options";
import { createPanel } from "../src/core/panel";
import {
  findSimilar,
  loadPost,
  loadSnapshot,
  loadUpdate,
} from "../src/adapter/load";
import { writes } from "../src/adapter/writes";
import { useWidgetActivity } from "../src/adapter/activity";
import type { Api } from "../src/adapter/api";

function makeApi(
  handler: (method: string, path: string, body?: unknown) => Promise<unknown>,
) {
  const calls: Array<{ method: string; path: string; body?: unknown }> = [];
  const api = {
    request: vi.fn(async (method: string, path: string, body?: unknown) => {
      calls.push({ method, path, body });
      return handler(method, path, body);
    }),
  } as unknown as Api;
  return { api, calls };
}

describe("multi-brand widget scoping (PR-3b)", () => {
  it("validates allowedBoards and changelogCategories and forwards repeated iframe query params", () => {
    expect(() =>
      initOptionsSchema.parse({
        instanceUrl: "https://kaneo.example.com",
        workspace: "acme",
        allowedBoards: [],
      }),
    ).toThrow();
    expect(() =>
      initOptionsSchema.parse({
        instanceUrl: "https://kaneo.example.com",
        workspace: "acme",
        changelogCategories: Array.from({ length: 21 }, (_, i) => `cat-${i}`),
      }),
    ).toThrow();

    const parsed = initOptionsSchema.parse({
      instanceUrl: "https://kaneo.example.com",
      workspace: "acme",
      allowedBoards: [" eigenn ", "shared"],
      changelogCategories: ["Billing, Tax", "Eigenn"],
    });
    expect(parsed.allowedBoards).toEqual(["eigenn", "shared"]);
    expect(parsed.changelogCategories).toEqual(["Billing, Tax", "Eigenn"]);

    const panel = createPanel({
      widgetUrl: "https://kaneo.example.com/api/quills-public/acme/widget",
      placement: "right",
      allowedBoards: parsed.allowedBoards,
      changelogCategories: parsed.changelogCategories,
      onBackdropClick: () => {},
    });
    const url = new URL(panel.iframe.src);
    expect(url.searchParams.getAll("boardScope")).toEqual(["eigenn", "shared"]);
    expect(url.searchParams.getAll("category")).toEqual([
      "Billing, Tax",
      "Eigenn",
    ]);
    panel.destroy();
  });

  it("fails closed on empty boardIds and forwards repeated categories to changelog & writes", async () => {
    const { api, calls } = makeApi(async (_method, path) => {
      if (path.startsWith("/widget/changelog/entry_1")) {
        return {
          id: "entry_1",
          title: "Other brand",
          content: "Body",
          publishedAt: new Date().toISOString(),
          author: null,
          categories: [{ id: "cat_b", name: "Conduitt", color: "#000" }],
          linkedPosts: [],
          requesterCount: 0,
        };
      }
      if (path.startsWith("/widget/changelog")) return { entries: [] };
      if (path.startsWith("/widget/posts/post_1/comments"))
        return { items: [] };
      if (path.startsWith("/widget/posts/post_1")) {
        return {
          id: "post_1",
          title: "Out of scope",
          content: "Body",
          board: { id: "board_b", name: "B", slug: "b" },
          status: null,
          stage: "open",
          author: { name: "A", avatarUrl: null },
          voted: false,
          following: false,
          createdAt: new Date().toISOString(),
        };
      }
      return { items: [], count: 0, announce: null, autoOpen: false };
    });

    // Empty boardIds -> zero /widget/posts requests!
    const snap = await loadSnapshot(api, {
      surfaces: {
        feedback: true,
        changelog: true,
        help: false,
        messenger: false,
      },
      boardIds: [],
      categories: ["Billing, Tax", "Eigenn"],
    });
    expect(snap.feedback).toEqual([]);
    expect(calls.some((c) => c.path.startsWith("/widget/posts"))).toBe(false);
    const changelogCall = calls.find((c) =>
      c.path.startsWith("/widget/changelog"),
    )!;
    const qs = new URL(changelogCall.path, "https://example.com").searchParams;
    expect(qs.getAll("categories")).toEqual(["Billing, Tax", "Eigenn"]);

    // findSimilar fails closed on []
    expect(await findSimilar(api, "export", undefined, [])).toEqual([]);
    // loadPost & loadUpdate filter out-of-scope deep links
    expect(await loadPost(api, "post_1", undefined, ["board_a"])).toBeNull();
    expect(
      await loadUpdate(api, "entry_1", undefined, undefined, ["Eigenn"]),
    ).toBeNull();

    // writes forwards categories to readUpdates, announced, updatesUnread and boardIds to draftPost/similarPosts
    const w = writes(api);
    await w.updatesUnread(undefined, ["Billing, Tax", "Eigenn"]);
    await w.readUpdates(undefined, ["Billing, Tax", "Eigenn"]);
    await w.announced(undefined, ["Billing, Tax", "Eigenn"]);
    await w.draftPost("Export CSV", undefined, ["board_a"]);
    await w.similarPosts("Export CSV", undefined, ["board_a"]);

    for (const prefix of [
      "/widget/changelog/unread",
      "/widget/changelog/read",
      "/widget/changelog/announced",
    ]) {
      const c = calls.find((item) => item.path.startsWith(prefix))!;
      expect(
        new URL(c.path, "https://example.com").searchParams.getAll(
          "categories",
        ),
      ).toEqual(["Billing, Tax", "Eigenn"]);
    }
    const draftCall = calls.find(
      (c) => c.path === "/widget/post-draft/improve",
    )!;
    expect(draftCall.body).toMatchObject({ boardIds: ["board_a"] });
    const simCall = calls.find((c) =>
      c.path.startsWith("/widget/posts/similar"),
    )!;
    expect(
      new URL(simCall.path, "https://example.com").searchParams.get("boardIds"),
    ).toBe("board_a");
  });

  it("holds activity fetch while scopedBoardIds is null, fails closed on [], and forwards boardIds on GET + PUT", async () => {
    const { api, calls } = makeApi(async (method) => {
      if (method === "GET") {
        return {
          items: [
            {
              id: "notif_1",
              postId: "post_1",
              title: "Req",
              kind: "reply",
              summary: "Hi",
              createdAt: new Date().toISOString(),
              unread: true,
            },
          ],
          unreadCount: 1,
        };
      }
      return {
        item: {
          id: "notif_1",
          postId: "post_1",
          title: "Req",
          kind: "reply",
          summary: "Hi",
          createdAt: new Date().toISOString(),
          unread: false,
        },
        unreadCount: 0,
      };
    });
    const onUnread = vi.fn();

    // Loading state (null): zero network calls
    const { result, rerender } = renderHook(
      ({ scope }: { scope: string[] | null | undefined }) =>
        useWidgetActivity({
          api,
          session: 1,
          identified: true,
          active: true,
          onUnread,
          scopedBoardIds: scope,
        }),
      { initialProps: { scope: null as string[] | null | undefined } },
    );
    expect(calls).toHaveLength(0);

    // Fail-closed empty scope ([]): zero network calls, unread=0
    rerender({ scope: [] });
    await waitFor(() => expect(onUnread).toHaveBeenCalledWith(0));
    expect(calls).toHaveLength(0);

    // Resolved scope: GET + PUT both include ?boardIds=board_a
    rerender({ scope: ["board_a"] });
    await waitFor(() => expect(result.current.activities).toHaveLength(1));
    expect(calls[0]!.path).toBe("/widget/activity?boardIds=board_a");
    await result.current.onReadActivity!("notif_1");
    expect(calls[1]!.path).toBe(
      "/widget/activity/notif_1/read?boardIds=board_a",
    );
  });
});
