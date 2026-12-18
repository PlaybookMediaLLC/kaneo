import { createElement, Fragment, type ReactNode } from "react";
import { expect, it, vi } from "vite-plus/test";
import { renderQuillsHook, teamElement } from "../../test/render";
import type { MailboxItem } from "./parts/mailbox-row";
import {
  mailboxSettingsDefaults,
  useSaveMailboxSettings,
} from "./use-mailbox-settings-form";

const wrapper = ({ children }: { children: ReactNode }) =>
  teamElement(createElement(Fragment, null, children));

it("maps mailbox defaults and rejects out-of-range alert thresholds", async () => {
  const defaults = mailboxSettingsDefaults({
    syncStallAlertMinutes: 90,
    noInboundAlertMinutes: 120,
    noInboundRespectOfficeHours: true,
    aliases: ["help@acme.test", "sales@acme.test"],
  } as unknown as MailboxItem);
  expect(defaults).toEqual({
    stallMinutes: "90",
    noInboundMinutes: "120",
    respectOfficeHours: true,
    aliasesText: "help@acme.test, sales@acme.test",
  });
  const view = renderQuillsHook(
    () => useSaveMailboxSettings("w1", "mb1", vi.fn()),
    { wrapper },
  );
  const invalid = await view.result.current({
    ...defaults,
    stallMinutes: "5",
  });
  expect(invalid).toMatchObject({ kind: "invalid" });
});
