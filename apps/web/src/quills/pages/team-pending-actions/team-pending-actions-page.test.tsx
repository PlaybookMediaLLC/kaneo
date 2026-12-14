import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { approveAssistantActionFixture } from "../../api/team/approve-assistant-action.fixture";
import { decideAssistantActionFixture } from "../../api/team/decide-assistant-action.fixture";
import { getAssistantPendingActionFixture } from "../../api/team/get-assistant-pending-action.fixture";
import { listAssistantPendingActionsFixture } from "../../api/team/list-assistant-pending-actions.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeamPendingActionsPage } from "./team-pending-actions-page";

const proposedAction = getAssistantPendingActionFixture.ok({
  id: "act-1",
  toolName: "refund_invoice",
  summary: "Issue $20 refund for INV-101",
  originRole: "customer_agent",
  status: "proposed",
  conversationId: "conv-1",
});

let api: ReturnType<typeof mockApi>;

describe("TeamPendingActionsPage", () => {
  describePageContract(meta, TeamPendingActionsPage, {
    loading: { prepare: () => mockApi().defer(() => undefined) },
    failed: { prepare: () => mockApi().fail() },
    empty: {
      prepare: () =>
        mockApi().reply(listAssistantPendingActionsFixture.ok({ items: [] })),
      assert: async (view) => {
        expect(await view.findByText("No pending actions")).toBeInTheDocument();
      },
    },
    ready: {
      prepare: () =>
        mockApi().reply(
          listAssistantPendingActionsFixture.ok({ items: [proposedAction] }),
        ),
      assert: async (view) => {
        expect(
          await view.findByText("Issue $20 refund for INV-101"),
        ).toBeInTheDocument();
        expect(view.getByText("refund_invoice")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        api = mockApi();
        api.reply(
          listAssistantPendingActionsFixture.ok({ items: [proposedAction] }),
        );
        api.reply(
          approveAssistantActionFixture.ok({
            action: { ...proposedAction, status: "executed" },
          }),
        );
        api.reply(listAssistantPendingActionsFixture.ok({ items: [] }));
      },
      act: async (view) => {
        fireEvent.click(await view.findByRole("button", { name: "Approve" }));
      },
      assert: async (view) => {
        await waitFor(() =>
          expect(api.calls("approveQuillsAssistantAction")).toHaveLength(1),
        );
        expect(await view.findByText("No pending actions")).toBeInTheDocument();
      },
    },
  });

  it("submits a rejection with an optional reason", async () => {
    api = mockApi();
    api.reply(
      listAssistantPendingActionsFixture.ok({ items: [proposedAction] }),
    );
    api.reply(
      decideAssistantActionFixture.ok({
        action: { ...proposedAction, status: "rejected" },
      }),
    );
    api.reply(listAssistantPendingActionsFixture.ok({ items: [] }));

    const view = renderPage(TeamPendingActionsPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "Reject" }));
    fireEvent.change(view.getByLabelText("Rejection reason (optional)"), {
      target: { value: "Policy exception required" },
    });
    fireEvent.click(view.getByRole("button", { name: "Confirm rejection" }));

    await waitFor(() =>
      expect(api.calls("decideQuillsAssistantAction")).toHaveLength(1),
    );
    expect(await api.calls("decideQuillsAssistantAction")[0]!.json()).toEqual({
      decision: "reject",
      reason: "Policy exception required",
    });
  });
});
