import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ShareConversationRows } from "./share-conversation-rows";

describe("ShareConversationRows", () => {
  it("shows loading and error states clearly", () => {
    const loadingView = renderComponent(
      <ShareConversationRows
        loading
        hasError={false}
        items={[]}
        nameById={new Map()}
        revokingId={null}
        onRevoke={vi.fn()}
      />,
    );
    expect(loadingView.getByText(/Loading/i)).toBeVisible();

    const errorView = renderComponent(
      <ShareConversationRows
        loading={false}
        hasError
        items={[]}
        nameById={new Map()}
        revokingId={null}
        onRevoke={vi.fn()}
      />,
    );
    expect(errorView.getByRole("alert")).toBeVisible();
  });

  it("disables sibling revoke buttons while one share revocation is pending", () => {
    const onRevoke = vi.fn();
    const view = renderComponent(
      <ShareConversationRows
        loading={false}
        hasError={false}
        items={[
          {
            id: "share_1",
            conversationId: "conv_1",
            principalId: "p_1",
            teamId: null,
            canReply: true,
            sharedByPrincipalId: null,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
          {
            id: "share_2",
            conversationId: "conv_1",
            principalId: "p_2",
            teamId: null,
            canReply: false,
            sharedByPrincipalId: null,
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        nameById={
          new Map([
            ["p_1", "Alice"],
            ["p_2", "Bob"],
          ])
        }
        revokingId="share_1"
        onRevoke={onRevoke}
      />,
    );
    const buttons = view.getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toBeDisabled();
    expect(buttons[1]).toBeDisabled();
    fireEvent.click(buttons[0]);
    expect(onRevoke).not.toHaveBeenCalled();
  });
});
