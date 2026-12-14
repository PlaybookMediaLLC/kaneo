import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getAssistantPendingActionFixture } from "../../../api/team/get-assistant-pending-action.fixture";
import { renderComponent } from "../../../test/render";
import { PendingActionCard } from "./pending-action-card";

const action = getAssistantPendingActionFixture.ok({
  id: "act-1",
  toolName: "update_priority",
  summary: "Escalate priority to urgent",
  originRole: "copilot",
  status: "proposed",
  conversationId: "conv-7",
  previewDiff: {
    targetType: "conversation",
    targetId: "conv-7",
    recordCount: 1,
    fields: [{ field: "priority", before: "normal", after: "urgent" }],
  },
});

describe("PendingActionCard", () => {
  it("renders summary, diff preview, conversation link, and approves on click", () => {
    const onApprove = vi.fn(async () => undefined);
    const view = renderComponent(
      <PendingActionCard
        workspaceId="ws-1"
        action={action}
        canDecide={true}
        deciding={false}
        onApprove={onApprove}
        onReject={vi.fn(async () => undefined)}
      />,
    );
    expect(view.getByText("Escalate priority to urgent")).toBeInTheDocument();
    expect(view.getByText("update_priority")).toBeInTheDocument();
    expect(view.getByText("urgent")).toBeInTheDocument();
    expect(
      view.getByRole("link", { name: "Open conversation" }),
    ).toHaveAttribute("href", "/feedback/ws-1/conversations/conv-7");

    fireEvent.click(view.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledWith("act-1");
  });

  it("opens the reject bar and forwards the trimmed reason", async () => {
    const onReject = vi.fn(async () => undefined);
    const view = renderComponent(
      <PendingActionCard
        workspaceId="ws-1"
        action={action}
        canDecide={true}
        deciding={false}
        onApprove={vi.fn(async () => undefined)}
        onReject={onReject}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Reject" }));
    fireEvent.change(view.getByLabelText("Rejection reason (optional)"), {
      target: { value: "  Not urgent  " },
    });
    fireEvent.click(view.getByRole("button", { name: "Confirm rejection" }));
    await waitFor(() =>
      expect(onReject).toHaveBeenCalledWith("act-1", "Not urgent"),
    );
  });
});
