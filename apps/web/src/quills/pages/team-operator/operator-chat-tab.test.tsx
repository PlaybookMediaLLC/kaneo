import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createOperatorThreadFixture } from "../../api/team/create-operator-thread.fixture";
import { getOperatorThreadFixture } from "../../api/team/get-operator-thread.fixture";
import { listOperatorThreadsFixture } from "../../api/team/list-operator-threads.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { OperatorChatTab } from "./operator-chat-tab";

describe("OperatorChatTab", () => {
  it("creates a thread from composer and forwards suggested proposals", async () => {
    const api = mockApi();
    api.reply(listOperatorThreadsFixture.ok({ items: [] }));
    api.reply(
      createOperatorThreadFixture.ok({
        thread: {
          id: "th_new",
          title: "Check spikes",
          source: "web",
          externalChannelRef: null,
          createdByPrincipalId: null,
          lastMessageAt: "2026-01-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        suggestedProposal: {
          targetType: "kb_article",
          action: "create",
          title: "Refund FAQ",
          rationale: "Addresses repeated billing questions",
          diffAfter: { title: "Refund FAQ", content: "Details" },
          evidenceRefs: [],
        },
      }),
    );
    api.reply(listOperatorThreadsFixture.ok({ items: [] }));
    api.reply(
      getOperatorThreadFixture.ok({
        thread: {
          id: "th_new",
          title: "Check spikes",
          source: "web",
          externalChannelRef: null,
          createdByPrincipalId: null,
          lastMessageAt: "2026-01-01T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        messages: [
          {
            id: "m_1",
            threadId: "th_new",
            authorPrincipalId: null,
            role: "operator",
            content: "Here is the spike summary.",
            evidence: [],
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );

    const onCreateProposal = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "ws_1",
          viewer: { kind: "user", id: "user_1" },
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
        <OperatorChatTab
          workspaceId="ws_1"
          onCreateProposalFromSuggestion={onCreateProposal}
        />
      </TeamRuntimeProvider>,
    );

    fireEvent.change(view.getByLabelText("Ask Operator"), {
      target: { value: "Check spikes" },
    });
    fireEvent.click(view.getByRole("button", { name: "Send" }));

    const cta = await view.findByRole("button", {
      name: "Create Reviewable Proposal",
    });
    fireEvent.click(cta);
    await waitFor(() =>
      expect(onCreateProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "th_new",
          title: "Refund FAQ",
        }),
      ),
    );
  });
});
