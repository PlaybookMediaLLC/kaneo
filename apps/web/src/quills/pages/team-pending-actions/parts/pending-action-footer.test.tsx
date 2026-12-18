import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getAssistantPendingActionFixture } from "../../../api/team/get-assistant-pending-action.fixture";
import { renderComponent } from "../../../test/render";
import { PendingActionFooter } from "./pending-action-footer";

const action = getAssistantPendingActionFixture.ok({
  id: "act_1",
  toolName: "refund_order",
  summary: "Refund order #123",
  originRole: "copilot",
  status: "proposed",
  conversationId: "conv_1",
});

describe("PendingActionFooter", () => {
  it("renders approve/reject buttons for proposed actions when permitted", () => {
    const onApprove = vi.fn(async () => undefined);
    const onStartReject = vi.fn();

    const view = renderComponent(
      <PendingActionFooter
        workspaceId="ws_1"
        action={action}
        isProposed
        canDecide
        rejecting={false}
        showConversationLink
        deciding={false}
        formattedExpiresAt="Jan 2, 2026"
        onStartReject={onStartReject}
        onApprove={onApprove}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledWith("act_1");

    fireEvent.click(view.getByRole("button", { name: "Reject" }));
    expect(onStartReject).toHaveBeenCalledTimes(1);
  });
});
