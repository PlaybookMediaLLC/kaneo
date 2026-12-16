import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { listConversationTagsFixture } from "../../api/team/list-conversation-tags.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useMacroActionOptions } from "./use-macro-action-options";

describe("useMacroActionOptions", () => {
  it("loads only the workspace lookups needed by the offered actions", async () => {
    const api = mockApi();
    api.reply(listConversationTagsFixture.ok());
    const macro = createMacroFixture.ok({
      actions: [{ type: "add_tag", tagId: "refund" }],
    });
    renderQuillsHook(() => useMacroActionOptions("workspace_test_1", [macro]), {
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
    await waitFor(() =>
      expect(api.calls("listQuillsConversationTags")).toHaveLength(1),
    );
    expect(api.calls("listQuillsTeams")).toHaveLength(0);
    expect(api.calls("listQuillsPrincipals")).toHaveLength(0);
  });
});
