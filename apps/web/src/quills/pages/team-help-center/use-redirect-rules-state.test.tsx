import { act } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterRedirectRulesFixture } from "../../api/team/list-help-center-redirect-rules.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useRedirectRulesState } from "./use-redirect-rules-state";

describe("useRedirectRulesState", () => {
  it("resets pagination offset when switching workspaces", () => {
    const api = mockApi();
    api.reply(
      listHelpCenterRedirectRulesFixture.ok({ rules: [], nextOffset: null }),
    );
    api.reply(
      listHelpCenterRedirectRulesFixture.ok({ rules: [], nextOffset: null }),
    );
    const runtime = {
      workspaceId: "ws-1",
      viewer: { kind: "user" as const, id: "u-1" },
      permissions: {
        read: true,
        create: false,
        update: false,
        delete: false,
        manageSettings: false,
        viewRevenue: false,
      },
    };
    const { result, rerender } = renderQuillsHook(
      (props: { workspaceId: string }) =>
        useRedirectRulesState(props.workspaceId, false),
      {
        initialProps: { workspaceId: "ws-1" },
        wrapper: ({ children }: { children: ReactNode }) => (
          <TeamRuntimeProvider value={runtime}>{children}</TeamRuntimeProvider>
        ),
      },
    );
    act(() => {
      result.current.setOffset(50);
    });
    expect(result.current.offset).toBe(50);
    rerender({ workspaceId: "ws-2" });
    expect(result.current.offset).toBe(0);
  });
});
