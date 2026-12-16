import { expect, it, vi } from "vite-plus/test";
import { act } from "@testing-library/react";
import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { renderQuillsHook } from "../../test/render";
import { TeamRuntimeProvider } from "../../team/runtime";
import { useFollowUpEditor } from "./use-follow-up-editor";

it("requires an explicit clear mode to remove an attribute", () => {
  const hook = renderQuillsHook(
    () =>
      useFollowUpEditor({
        config: getReplyFollowUpsFixture.ok(),
        actions: [],
        onUse: vi.fn(),
        onClose: vi.fn(),
      }),
    {
      wrapper: ({ children }) => (
        <TeamRuntimeProvider
          value={{
            workspaceId: "ws",
            viewer: { kind: "user", id: "one" },
            permissions: {
              read: true,
              update: true,
              manageSettings: false,
              delete: false,
              create: false,
            },
          }}
        >
          {children}
        </TeamRuntimeProvider>
      ),
    },
  );
  const attribute = {
    type: "set_attribute" as const,
    id: "a",
    key: "plan",
    rawValue: "",
  };
  act(() => hook.result.current.setDraft([{ ...attribute, mode: "string" }]));
  expect(hook.result.current.valid).toBe(false);
  act(() => hook.result.current.setDraft([{ ...attribute, mode: "list" }]));
  expect(hook.result.current.valid).toBe(false);
  act(() => hook.result.current.setDraft([{ ...attribute, mode: "null" }]));
  expect(hook.result.current.valid).toBe(true);
});
