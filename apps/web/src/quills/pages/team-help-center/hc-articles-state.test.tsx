import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../team/runtime";
import { renderQuillsHook } from "../../test/render";
import { useHcArticleActions } from "./hc-articles-state";

const wrapper = ({ children }: { children: ReactNode }) => (
  <TeamRuntimeProvider
    value={{
      workspaceId: "workspace_test_1",
      viewer: { kind: "user", id: "user_test_1" },
      permissions: {
        read: true,
        create: true,
        update: true,
        delete: true,
        manageSettings: true,
        viewRevenue: true,
      },
    }}
  >
    {children}
  </TeamRuntimeProvider>
);

describe("useHcArticleActions", () => {
  it("exposes category and article mutation helpers", () => {
    const { result } = renderQuillsHook(
      () => useHcArticleActions("workspace_test_1"),
      { wrapper },
    );
    expect(typeof result.current.saveCategory).toBe("function");
    expect(typeof result.current.saveArticle).toBe("function");
  });
});
