import { useForm } from "react-hook-form";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import {
  mailboxSettingsDefaults,
  type MailboxSettingsValues,
} from "../use-mailbox-settings-form";
import type { MailboxItem } from "./mailbox-row";
import { MailboxSettingsFields } from "./mailbox-settings-fields";

const MAILBOX = {
  id: "mb_1",
  emailAddress: "support@example.com",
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
  aliases: ["help@example.com"],
} as unknown as MailboxItem;

function Harness() {
  const form = useForm<MailboxSettingsValues>({
    defaultValues: mailboxSettingsDefaults(MAILBOX),
  });
  return <MailboxSettingsFields mailbox={MAILBOX} form={form} />;
}

describe("MailboxSettingsFields", () => {
  it("renders alert threshold and alias inputs populated from mailbox defaults", () => {
    const view = renderComponent(<Harness />);
    expect(view.getByDisplayValue("60")).toBeInTheDocument();
    expect(view.getByDisplayValue("help@example.com")).toBeInTheDocument();
  });
});
