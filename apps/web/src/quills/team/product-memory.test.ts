import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  isSafeFeedbackPath,
  isSafeProjectsPath,
  projectsHomeHref,
  readProductMemory,
  recordProductPath,
  resolveDashboardLandingHref,
  resolveSwitchHref,
  setActiveProduct,
  splitHref,
} from "./product-memory";

describe("product-memory", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("validates workspace-scoped Projects and Feedback paths and rejects foreign, encoded or unsafe URLs", () => {
    expect(
      isSafeProjectsPath(
        "ws_1",
        "/dashboard/workspace/ws_1/project/proj_1/board?filter=mine",
      ),
    ).toBe(true);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/quills/posts"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1//quills/posts"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/./quills/posts"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/%71uills/posts"),
    ).toBe(false);
    expect(isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_2")).toBe(false);
    expect(isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_10")).toBe(
      false,
    );
    expect(
      isSafeProjectsPath("ws_1", "//evil.example/dashboard/workspace/ws_1"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/../ws_2"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/%2e%2e/ws_2"),
    ).toBe(false);
    expect(
      isSafeProjectsPath("ws_1", "/dashboard/workspace/ws_1/project a"),
    ).toBe(false);

    expect(
      isSafeFeedbackPath(
        "ws_1",
        "/feedback/ws_1/conversations/queue?status=open#inbound",
      ),
    ).toBe(true);
    expect(isSafeFeedbackPath("ws_1", "/feedback/ws_2/posts")).toBe(false);
    expect(isSafeFeedbackPath("ws_1", "/feedback/ws_10/posts")).toBe(false);
    expect(isSafeFeedbackPath("ws_1", "/feedback/ws_1/%2e%2e/ws_2")).toBe(
      false,
    );
    expect(isSafeFeedbackPath("ws_1", "/feedback/ws_1/%2fws_2")).toBe(false);
    expect(
      isSafeFeedbackPath("ws_1", "https://evil.example/feedback/ws_1"),
    ).toBe(false);
  });

  it("splits paths with typed search params, secondary question marks, and hashes", () => {
    expect(
      splitHref("/feedback/ws_1/posts?new=true&page=2&q=why?because#inbound"),
    ).toEqual({
      to: "/feedback/ws_1/posts",
      search: { new: true, page: 2, q: "why?because" },
      hash: "inbound",
    });
  });

  it("records and restores last-visited routes per user and workspace", () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "projects",
      "/dashboard/workspace/ws_1/project/p1/board",
    );
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/conversations/queue",
    );

    // Switching back to Projects restores the exact board.
    expect(resolveSwitchHref("user_1", "ws_1", "projects", "feedback")).toBe(
      "/dashboard/workspace/ws_1/project/p1/board",
    );
    // Switching back to Feedback restores the exact queue.
    expect(resolveSwitchHref("user_1", "ws_1", "feedback", "projects")).toBe(
      "/feedback/ws_1/conversations/queue",
    );
    // Clicking the already-active tab goes to that product's home.
    expect(resolveSwitchHref("user_1", "ws_1", "projects", "projects")).toBe(
      projectsHomeHref("ws_1"),
    );
    expect(resolveSwitchHref("user_1", "ws_1", "feedback", "feedback")).toBe(
      "/feedback/ws_1",
    );

    // Different user or different workspace sees none of user_1 / ws_1 memory.
    expect(readProductMemory("user_2", "ws_1")).toBeNull();
    expect(readProductMemory("user_1", "ws_2")).toBeNull();
  });

  it("resolves post-login landing to remembered Feedback only when readQuills is granted", () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/posts?statusId=status_1",
    );

    expect(resolveDashboardLandingHref("user_1", "ws_1", true)).toBe(
      "/feedback/ws_1/posts?statusId=status_1",
    );

    // Downgraded permissions fail closed to Projects Home and reset active product.
    expect(resolveDashboardLandingHref("user_1", "ws_1", false)).toBe(
      "/dashboard/workspace/ws_1",
    );
    expect(readProductMemory("user_1", "ws_1")?.active).toBe("projects");
  });

  it("defaults to Projects Home when no memory exists or storage is blocked", () => {
    expect(resolveDashboardLandingHref("user_1", "ws_1", true)).toBe(
      "/dashboard/workspace/ws_1",
    );
    const spy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    expect(readProductMemory("user_1", "ws_1")).toBeNull();
    spy.mockRestore();
  });

  it("ignores tampered foreign paths stored in localStorage", () => {
    window.localStorage.setItem(
      JSON.stringify(["quills.product-memory", "user_1", "ws_1"]),
      JSON.stringify({
        active: "feedback",
        projectsPath: "/dashboard/workspace/ws_other/project/p9/board",
        feedbackPath: "/feedback/ws_other/conversations/queue",
      }),
    );

    expect(readProductMemory("user_1", "ws_1")).toEqual({
      active: "feedback",
      projectsPath: undefined,
      feedbackPath: undefined,
    });
    expect(resolveDashboardLandingHref("user_1", "ws_1", true)).toBe(
      "/feedback/ws_1",
    );
    setActiveProduct("user_1", "ws_1", "projects");
    expect(resolveDashboardLandingHref("user_1", "ws_1", true)).toBe(
      "/dashboard/workspace/ws_1",
    );
  });
});
