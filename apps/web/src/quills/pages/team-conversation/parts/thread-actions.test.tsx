import { describe, it, expect } from "vite-plus/test";
import { fireEvent, waitFor } from "@testing-library/react";
import { press } from "../../../test/actions";
import { threadActions } from "../thread-actions";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
describe("Thread actions", () => {
  it("shows the handoff note without message actions", () => {
    const view = renderComponent(
      threadActions({ senderType: "system", systemKind: "assistant_handoff" }),
    );
    const note = view.getByText("Private note");
    expect(note).toBeVisible();
    expect(view.queryAllByRole("button")).toHaveLength(0);
    fireEvent.contextMenu(note);
    expect(view.queryByRole("menu")).toBeNull();
  });

  it("confirms team-only delete from the context menu before calling the API", async () => {
    const api = mockApi();
    const view = renderComponent(
      threadActions({
        isInternal: false,
        senderType: "visitor",
      }),
    );
    fireEvent.contextMenu(view.getByText("Private note"));
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Delete message" }),
    );
    expect(await view.findByText(/won’t recall email/)).toBeVisible();
    expect(api.calls("deleteQuillsConversationMessage")).toHaveLength(0);
    api.reply({
      id: "id_test_1",
      conversationId: "conversation_id_test_1",
      deletedAt: "2026-01-01T00:00:00Z",
      isInternal: false,
    });
    press("Delete message");
    await waitFor(() =>
      expect(api.calls("deleteQuillsConversationMessage")).toHaveLength(1),
    );
  });
});
