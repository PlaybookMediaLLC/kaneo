import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { approveAssistantActionFixture } from "../../api/team/approve-assistant-action.fixture";
import { approveAssistantDraftFixture } from "../../api/team/approve-assistant-draft.fixture";
import { dismissAssistantDraftFixture } from "../../api/team/dismiss-assistant-draft.fixture";
import { getAssistantPendingActionFixture } from "../../api/team/get-assistant-pending-action.fixture";
import { listAssistantPendingActionsFixture } from "../../api/team/list-assistant-pending-actions.fixture";
import { listConversationAssistantDraftsFixture } from "../../api/team/list-conversation-assistant-drafts.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { ConversationAiPendingPanel } from "./conversation-ai-pending-panel";

const pendingAction = getAssistantPendingActionFixture.ok({
  id: "act-2",
  toolName: "tag_conversation",
  summary: "Add billing tag",
  conversationId: "conv-2",
  status: "proposed",
});

const pendingDraft = {
  id: "draft-1",
  conversationId: "conv-2",
  content: "Here is your invoice copy.",
  citations: [],
  confidence: 0.87,
  status: "pending" as const,
  sentMessageId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  reviewedAt: null,
};

function renderPanel() {
  return renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws-1",
        viewer: { kind: "user", id: "user-1" },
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
      <ConversationAiPendingPanel workspaceId="ws-1" conversationId="conv-2" />
    </TeamRuntimeProvider>,
  );
}

describe("ConversationAiPendingPanel", () => {
  it("renders nothing when there are no pending actions or drafts", async () => {
    const api = mockApi();
    api.reply(listAssistantPendingActionsFixture.ok({ items: [] }));
    api.reply(listConversationAssistantDraftsFixture.ok({ items: [] }));
    const view = renderPanel();
    await waitFor(() =>
      expect(api.calls("listQuillsAssistantPendingActions")).toHaveLength(1),
    );
    expect(
      view.queryByRole("region", { name: "AI approvals & drafts" }),
    ).toBeNull();
  });

  it("approves a draft and approves a pending action", async () => {
    const api = mockApi();
    api.reply(
      listAssistantPendingActionsFixture.ok({ items: [pendingAction] }),
    );
    api.reply(
      listConversationAssistantDraftsFixture.ok({ items: [pendingDraft] }),
    );
    api.reply(approveAssistantDraftFixture.ok());
    api.reply(listConversationAssistantDraftsFixture.ok({ items: [] }));
    api.reply(approveAssistantActionFixture.ok());
    api.reply(listAssistantPendingActionsFixture.ok({ items: [] }));

    const view = renderPanel();
    expect(await view.findByText("Add billing tag")).toBeInTheDocument();
    expect(
      view.getByDisplayValue("Here is your invoice copy."),
    ).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Approve & send" }));
    await waitFor(() =>
      expect(api.calls("approveQuillsAssistantDraft")).toHaveLength(1),
    );

    fireEvent.click(view.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(api.calls("approveQuillsAssistantAction")).toHaveLength(1),
    );
  });

  it("dismisses a pending AI draft", async () => {
    const api = mockApi();
    api.reply(listAssistantPendingActionsFixture.ok({ items: [] }));
    api.reply(
      listConversationAssistantDraftsFixture.ok({ items: [pendingDraft] }),
    );
    api.reply(dismissAssistantDraftFixture.ok({ status: "dismissed" }));
    api.reply(listConversationAssistantDraftsFixture.ok({ items: [] }));

    const view = renderPanel();
    fireEvent.click(await view.findByRole("button", { name: "Dismiss" }));
    await waitFor(() =>
      expect(api.calls("dismissQuillsAssistantDraft")).toHaveLength(1),
    );
  });
});
