import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { listMacrosFixture } from "../../api/team/list-macros.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useSavedReplies } from "./use-saved-replies";

describe("useSavedReplies", () => {
  it("tracks only the last chosen macro and drops actions when the draft is cleared", async () => {
    const api = mockApi();
    const first = createMacroFixture.ok({
      id: "m1",
      name: "First",
      actions: [{ type: "close" }],
    });
    const last = createMacroFixture.ok({ id: "m2", name: "Last", actions: [] });
    api.reply(listMacrosFixture.ok({ items: [first, last] }));
    const insert = vi.fn();
    const { result } = renderQuillsHook(
      () =>
        useSavedReplies({ input: { current: null }, enabled: true, insert }),
      {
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
      },
    );
    act(() => result.current.change("/"));
    await waitFor(() => expect(result.current.macros).toHaveLength(2));
    act(() => result.current.choose(first));
    expect(result.current.selected).toEqual(first);
    act(() => result.current.change("Thanks /las"));
    act(() => result.current.choose(last));
    expect(result.current.selected).toEqual(last);
    expect(insert).toHaveBeenLastCalledWith(last.body, 7, 11);
    act(() => result.current.change(""));
    expect(result.current.selected).toBeNull();
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
  });
});
