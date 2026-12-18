import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MailboxHealthSummary } from "./mailbox-health-summary";
import type { MailboxItem } from "./mailbox-row";

const baseMailbox = {
  id: "mb_1",
  emailAddress: "support@acme.test",
  provider: "gmail",
  kind: "shared",
  status: "degraded",
  aiEnabled: true,
  lastSyncedAt: null,
  lastInboundAt: null,
  lastErrorCode: "AUTH_EXPIRED",
  consecutiveFailures: 3,
  syncStallAlertMinutes: 60,
  noInboundAlertMinutes: null,
  noInboundRespectOfficeHours: true,
  aliases: [],
} as unknown as MailboxItem;

it("renders never-synced placeholders and formatted error counts", () => {
  const view = renderComponent(<MailboxHealthSummary mailbox={baseMailbox} />);
  expect(view.getAllByText("Never")).toHaveLength(2);
  expect(view.getByText("AUTH_EXPIRED (3)")).toBeInTheDocument();
});
