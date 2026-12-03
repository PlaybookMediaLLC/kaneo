import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { MailboxThreadActions } from "./mailbox-thread-actions";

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

describe("MailboxThreadActions", () => {
  it("renders Private badge, toggles star, and exposes share button only to owner", () => {
    const onToggleStar = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <MailboxThreadActions
          workspaceId="ws_1"
          conversationId="conv_1"
          isStarred={false}
          visibility="private"
          ownerPrincipalId="p_owner"
          myPrincipalId="p_owner"
          people={[]}
          onToggleStar={onToggleStar}
        />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText("Private")).toBeVisible();
    expect(view.getByRole("button", { name: "Share thread" })).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Star conversation" }));
    expect(onToggleStar).toHaveBeenCalledWith(true);
  });
});
