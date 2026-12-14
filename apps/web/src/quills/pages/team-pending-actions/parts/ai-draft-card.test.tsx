import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { AiDraftCard } from "./ai-draft-card";

const draft = {
  id: "draft-1",
  conversationId: "conv-1",
  content: "Initial AI reply",
  citations: [
    {
      type: "article" as const,
      id: "art-1",
      title: "Billing FAQ",
      url: "https://help.example.com/billing",
    },
  ],
  confidence: 0.91,
  status: "pending" as const,
  sentMessageId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  reviewedAt: null,
};

describe("AiDraftCard", () => {
  it("edits draft content and calls onApprove with trimmed text", () => {
    const onApprove = vi.fn(async () => undefined);
    const onDismiss = vi.fn(async () => undefined);
    const view = renderComponent(
      <AiDraftCard
        draft={draft}
        canDecide={true}
        approving={false}
        dismissing={false}
        onApprove={onApprove}
        onDismiss={onDismiss}
      />,
    );
    expect(view.getByText("91% confidence")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Billing FAQ" })).toHaveAttribute(
      "href",
      "https://help.example.com/billing",
    );
    fireEvent.change(view.getByLabelText("Edit reply"), {
      target: { value: "  Updated reply  " },
    });
    fireEvent.click(view.getByRole("button", { name: "Approve & send" }));
    expect(onApprove).toHaveBeenCalledWith("draft-1", "Updated reply");

    fireEvent.click(view.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledWith("draft-1");
  });

  it("hides decision buttons when canDecide is false", () => {
    const view = renderComponent(
      <AiDraftCard
        draft={draft}
        canDecide={false}
        approving={false}
        dismissing={false}
        onApprove={vi.fn(async () => undefined)}
        onDismiss={vi.fn(async () => undefined)}
      />,
    );
    expect(view.queryByRole("button", { name: "Approve & send" })).toBeNull();
    expect(view.getByLabelText("Edit reply")).toBeDisabled();
  });
});
