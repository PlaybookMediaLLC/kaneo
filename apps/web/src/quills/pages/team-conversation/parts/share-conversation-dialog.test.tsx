import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getConversationFixture } from "../../../api/team/get-conversation.fixture";
import { listConversationSharesFixture } from "../../../api/team/list-conversation-shares.fixture";
import { shareConversationFixture } from "../../../api/team/share-conversation.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ShareConversationDialog } from "./share-conversation-dialog";

const team = {
  workspaceId: "ws_1",
  viewer: { kind: "user" as const, id: "user_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
  },
};

describe("ShareConversationDialog", () => {
  it("shares a private conversation with a teammate", async () => {
    const api = mockApi();
    api.reply(listConversationSharesFixture.ok());
    api.reply(shareConversationFixture.ok());
    api.reply(listConversationSharesFixture.ok());
    api.reply(getConversationFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <ShareConversationDialog
          workspaceId="ws_1"
          conversationId="conv_1"
          open
          onOpenChange={vi.fn()}
          people={[
            {
              id: "principal_1",
              userId: "u1",
              name: "Owner",
              avatarUrl: null,
              role: "owner",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
            {
              id: "principal_2",
              userId: "u2",
              name: "Alice",
              avatarUrl: null,
              role: "member",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ]}
          myPrincipalId="principal_1"
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.click(await view.findByRole("button", { name: "Add access" }));
    await waitFor(() =>
      expect(api.calls("shareQuillsConversation")).toHaveLength(1),
    );
  });
});
