import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import type { MailboxItem } from "./mailbox-row";
import { MailboxSettingsDialog } from "./mailbox-settings-dialog";

const mailbox = {
  id: "mb_1",
  emailAddress: "support@acme.test",
  provider: "gmail",
  kind: "shared",
  status: "active",
  aiEnabled: true,
  lastSyncedAt: null,
  lastInboundAt: null,
  lastErrorCode: null,
  consecutiveFailures: 0,
  syncStallAlertMinutes: 60,
  noInboundAlertMinutes: null,
  noInboundRespectOfficeHours: true,
  aliases: ["help@acme.test"],
} as unknown as MailboxItem;

it("validates alert thresholds before saving mailbox settings", async () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(
      <MailboxSettingsDialog
        workspaceId="w1"
        mailbox={mailbox}
        open
        onOpenChange={vi.fn()}
      />,
    ),
  );
  const stall = view.getByPlaceholderText("60");
  fireEvent.change(stall, { target: { value: "5" } });
  fireEvent.click(view.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(view.getByRole("alert")).toHaveTextContent(/15 and 10,080/),
  );
  expect(api.calls()).toHaveLength(0);
});
