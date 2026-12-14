import { act } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useMacroActions } from "./use-macro-actions";

describe("useMacroActions", () => {
  it("creates and deletes macros via generated mutations", async () => {
    const api = mockApi();
    const created = createMacroFixture.ok({ id: "m_1", name: "Intro" });
    api.reply(created);
    api.reply({ id: "m_1" });
    const view = renderQuillsHook(() => useMacroActions("workspace_test_1"), {
      wrapper: ({ children }) => (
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
            },
          }}
        >
          {children}
        </TeamRuntimeProvider>
      ),
    });
    await act(async () => {
      await view.result.current.save(null, {
        name: "Intro",
        body: "Hello!",
        scope: "support",
        actions: [],
      });
      await view.result.current.remove(created);
    });
    expect(api.calls("createQuillsMacro")).toHaveLength(1);
    expect(api.calls("deleteQuillsMacro")).toHaveLength(1);
  });
});
