import { getEmailAutoAckFixture } from "../../api/team/get-email-auto-ack.fixture";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getEmailChannelConfigFixture } from "../../api/team/get-email-channel-config.fixture";
import { getEmailChannelStatusFixture } from "../../api/team/get-email-channel-status.fixture";
import { listMailboxesFixture } from "../../api/team/list-mailboxes.fixture";
import { listOffboardingMailboxesFixture } from "../../api/team/list-offboarding-mailboxes.fixture";
import { listRecentEmailLogFixture } from "../../api/team/list-recent-email-log.fixture";
import { setInboundForwardingFixture } from "../../api/team/set-inbound-forwarding.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsEmailPage } from "./settings-conversations-email-page";

const route = setInboundForwardingFixture.ok({
  address: "inbox@mail.example.test",
});
const config = getEmailChannelConfigFixture.ok({
  inboundRoute: route,
  sendingAddresses: [
    setInboundForwardingFixture.ok({
      id: "account_1",
      role: "sending",
      address: "help@example.test",
    }),
  ],
  domains: [
    {
      id: "domain_1",
      domain: "example.test",
      status: "pending",
      dnsRecords: [
        {
          type: "TXT",
          host: "_dmarc",
          value: "v=DMARC1; p=none",
          purpose: "DMARC",
        },
      ],
      verifiedAt: null,
      mailFromLabel: "mail",
      dkimMode: "easy",
      dkimSelector: null,
      provider: null,
      failureReason: null,
      failingSince: null,
      sendsFromPlatform: false,
      signingKeyPending: false,
      autoCheckUntil: null,
      lastCheckedAt: null,
    },
  ],
});

let api: ReturnType<typeof mockApi>;
const ready = () => {
  api = mockApi();
  api.reply(getEmailChannelStatusFixture.ok({ inboundConfigured: true }));
  api.reply(config);
  api.reply(listRecentEmailLogFixture.ok());
  api.reply(listMailboxesFixture.ok());
  api.reply(listOffboardingMailboxesFixture.ok());
  api.reply(
    getEmailAutoAckFixture.ok({
      variables: [
        "customer.name",
        "workspace.name",
        "conversation.reference",
        "officeHours.nextOpen",
      ],
      nextOpening: "Monday 09:00 (Europe/Paris)",
    }),
  );
};

describe("SettingsConversationsEmailPage", () => {
  describePageContract(meta, SettingsConversationsEmailPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 6; index += 1) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 6; index += 1) api.fail();
      },
    },
    ready: {
      prepare: ready,
      assert: async (view) => {
        expect(await view.findByText("Receiving")).toBeVisible();
        expect(view.getByText("Connected mailboxes")).toBeVisible();
        expect(
          view.getByRole("group", { name: "Inbox address" }),
        ).toHaveTextContent("inbox@mail.example.test");
        expect(view.getByText("help@example.test")).toBeVisible();
        expect(
          view.getByRole("group", { name: "TXT record value" }),
        ).toHaveTextContent("v=DMARC1; p=none");
        expect(view.getByText("No email yet")).toBeVisible();
      },
    },
    done: {
      prepare: () => {
        ready();
        api.reply({ ...route, forwardingTarget: "team@example.test" });
        api.reply(config);
      },
      act: async (view) => {
        fireEvent.change(await view.findByLabelText("Forward a copy to"), {
          target: { value: "team@example.test" },
        });
        fireEvent.click(view.getByRole("button", { name: "Save" }));
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("setQuillsInboundForwarding")).toHaveLength(1),
        );
        expect(
          await api.calls("setQuillsInboundForwarding")[0]!.json(),
        ).toEqual({ forwardingTarget: "team@example.test" });
      },
    },
  });

  it("previews supported variables as plain text and saves with the keyboard", async () => {
    ready();
    api.reply(getEmailAutoAckFixture.ok({ enabled: true }));
    api.reply(getEmailAutoAckFixture.ok({ enabled: true }));
    const view = renderPage(SettingsConversationsEmailPage, meta);
    const body = await view.findByLabelText("Acknowledgement message");
    expect(
      view.getByRole("switch", { name: "Only outside office hours" }),
    ).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(
      view.getByRole("switch", { name: "Confirm new email conversations" }),
    );
    fireEvent.change(body, {
      target: {
        value: "Hi {{customer.name}} <script> {{officeHours.nextOpen}}",
      },
    });
    expect(
      view.getByText("Hi Ada <script> Monday 09:00 (Europe/Paris)"),
    ).toBeVisible();
    fireEvent.keyDown(body, { key: "Enter", metaKey: true });
    await waitFor(() =>
      expect(api.calls("setQuillsEmailAutoAck")).toHaveLength(1),
    );
    expect(await api.calls("setQuillsEmailAutoAck")[0]!.json()).toMatchObject({
      enabled: true,
      subject: null,
      body: "Hi {{customer.name}} <script> {{officeHours.nextOpen}}",
      cooldownHours: 24,
    });
  });
  it("adds a sending address for the chosen area", async () => {
    ready();
    api.reply(setInboundForwardingFixture.ok({ address: "news@example.test" }));
    api.reply(config);
    const view = renderPage(SettingsConversationsEmailPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "Add address" }));
    const dialog = await view.findByRole("dialog", { name: "Add address" });
    fireEvent.change(within(dialog).getByLabelText("Address"), {
      target: { value: "news@example.test" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(api.calls("createQuillsSendingAddress")).toHaveLength(1),
    );
    expect(await api.calls("createQuillsSendingAddress")[0]!.json()).toEqual({
      address: "news@example.test",
      module: "support",
    });
  });

  it("shows personal mailboxes to non-admins without calling admin-only queries", async () => {
    api = mockApi();
    api.reply(listMailboxesFixture.ok());
    const view = renderPage(SettingsConversationsEmailPage, meta, {
      permissions: { manageSettings: false, update: true },
    });
    expect(await view.findByText("My connected mailboxes")).toBeVisible();
    expect(api.calls("getQuillsEmailAutoAck")).toHaveLength(0);
    expect(view.queryByText("Email acknowledgements")).toBeNull();
    expect(api.calls("getQuillsEmailChannelConfig")).toHaveLength(0);
    expect(api.calls("listQuillsOffboardingMailboxes")).toHaveLength(0);
  });

  it("enables inbound email on a fresh workspace from setup and scrolls to #inbound/#domains", async () => {
    api = mockApi();
    api.reply(getEmailChannelStatusFixture.ok({ inboundConfigured: false }));
    api.reply(
      getEmailChannelConfigFixture.ok({
        inboundRoute: null,
        sendingAddresses: [],
        domains: [],
      }),
    );
    api.reply(listRecentEmailLogFixture.ok());
    api.reply(listMailboxesFixture.ok());
    api.reply(listOffboardingMailboxesFixture.ok());
    api.reply(
      getEmailAutoAckFixture.ok({
        variables: [
          "customer.name",
          "workspace.name",
          "conversation.reference",
          "officeHours.nextOpen",
        ],
        nextOpening: "Monday 09:00 (Europe/Paris)",
      }),
    );
    api.reply(
      setInboundForwardingFixture.ok({ address: "support@inbox.test" }),
    );
    api.reply(
      getEmailChannelConfigFixture.ok({
        inboundRoute: setInboundForwardingFixture.ok({
          address: "support@inbox.test",
        }),
        sendingAddresses: [],
        domains: [],
      }),
    );

    window.location.hash = "#inbound";
    try {
      const view = renderPage(SettingsConversationsEmailPage, meta, {
        search: { from: "setup" },
      });
      const enableBtn = await view.findByRole("button", {
        name: "Enable inbound email",
      });
      fireEvent.click(enableBtn);
      await waitFor(() =>
        expect(api.calls("setQuillsInboundTrust")).toHaveLength(1),
      );
      expect(await api.calls("setQuillsInboundTrust")[0]!.json()).toEqual({
        inboundTrust: "strict",
      });
      expect(document.getElementById("inbound")).not.toBeNull();
      expect(document.getElementById("domains")).not.toBeNull();
    } finally {
      window.location.hash = "";
    }
  });
});
