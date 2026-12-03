import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { ConnectedMailboxesSection } from "./connected-mailboxes-section";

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

describe("ConnectedMailboxesSection", () => {
  it("renders empty state and opens the IMAP dialog", async () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <ConnectedMailboxesSection workspaceId="ws_1" mailboxes={[]} />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText("No connected mailboxes")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Connect IMAP" }));
    expect(
      await view.findByRole("dialog", { name: "Connect IMAP/SMTP mailbox" }),
    ).toBeVisible();
  });
});
