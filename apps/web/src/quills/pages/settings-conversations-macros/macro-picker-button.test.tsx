import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { applyMacroFixture } from "../../api/team/apply-macro.fixture";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { listMacrosFixture } from "../../api/team/list-macros.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { MacroPickerButton } from "./macro-picker-button";

const renderPicker = (onInsertBody = vi.fn()) =>
  renderComponent(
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
      <MacroPickerButton
        workspaceId="workspace_test_1"
        conversationId="conv_1"
        onInsertBody={onInsertBody}
      />
    </TeamRuntimeProvider>,
  );

describe("MacroPickerButton", () => {
  it("does not fetch macros while closed, then lists and applies on open", async () => {
    const api = mockApi();
    const onInsertBody = vi.fn();
    const view = renderPicker(onInsertBody);
    expect(api.calls("listQuillsMacros")).toHaveLength(0);

    const macro = createMacroFixture.ok({
      id: "macro_1",
      name: "Refund policy",
      body: "Here is our refund policy.",
      actions: [{ type: "close" }],
    });
    api.reply(listMacrosFixture.ok({ items: [macro] }));
    api.reply(
      applyMacroFixture.ok({
        body: "Here is our refund policy.",
        applied: ["close"],
      }),
    );

    fireEvent.click(view.getByRole("button", { name: "Macros" }));
    const item = await view.findByRole("button", { name: /Refund policy/i });
    expect(api.calls("listQuillsMacros")).toHaveLength(1);
    fireEvent.click(item);
    await waitFor(() =>
      expect(onInsertBody).toHaveBeenCalledWith("Here is our refund policy.", [
        "close",
      ]),
    );
    expect(api.calls("applyQuillsMacro")).toHaveLength(1);
  });
});
