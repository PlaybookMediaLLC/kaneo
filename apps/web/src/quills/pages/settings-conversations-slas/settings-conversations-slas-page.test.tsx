import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createSlaPolicyFixture } from "../../api/team/create-sla-policy.fixture";
import { getSlaOfficeHoursFixture } from "../../api/team/get-sla-office-hours.fixture";
import { listSlaPoliciesFixture } from "../../api/team/list-sla-policies.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsSlasPage } from "./settings-conversations-slas-page";

const enterprisePolicy = createSlaPolicyFixture.ok({
  id: "sla_1",
  name: "Enterprise SLA",
  firstResponseTargetSecs: 900,
  pauseOnSnooze: true,
});

const archivedPolicy = createSlaPolicyFixture.ok({
  id: "sla_2",
  name: "Legacy SLA",
  firstResponseTargetSecs: 3600,
  archivedAt: "2026-01-02T00:00:00.000Z",
});

let api: ReturnType<typeof mockApi>;
const replySlaReads = (
  items = [enterprisePolicy],
  officeHoursEnabled = false,
) => {
  api = mockApi();
  api.reply(listSlaPoliciesFixture.ok({ items }));
  api.reply(getSlaOfficeHoursFixture.ok({ officeHoursEnabled }));
};

describe("SettingsConversationsSlasPage", () => {
  describePageContract(meta, SettingsConversationsSlasPage, {
    loading: {
      prepare: () => {
        const m = mockApi();
        m.defer(() => undefined);
        m.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const m = mockApi();
        m.fail();
        m.reply(getSlaOfficeHoursFixture.ok());
      },
    },
    ready: {
      prepare: () => replySlaReads([enterprisePolicy], true),
      assert: async (view) => {
        expect(await view.findByText("Enterprise SLA")).toBeVisible();
        expect(
          view.getByText("Workspace office hours are enabled."),
        ).toBeVisible();
        expect(
          view.getByRole("link", { name: "Configure office hours" }),
        ).toHaveAttribute(
          "href",
          "/feedback/workspace_test_1/settings/conversations/general",
        );
      },
    },
    done: {
      prepare: () => {
        replySlaReads([enterprisePolicy]);
        api.reply({
          ...enterprisePolicy,
          archivedAt: "2026-01-03T00:00:00.000Z",
        });
        api.reply(
          listSlaPoliciesFixture.ok({
            items: [
              { ...enterprisePolicy, archivedAt: "2026-01-03T00:00:00.000Z" },
            ],
          }),
        );
      },
      act: async (view) => {
        fireEvent.click(await view.findByRole("button", { name: "Archive" }));
        const dialog = await view.findByRole("alertdialog");
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Archive" }),
        );
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("archiveQuillsSlaPolicy")).toHaveLength(1),
        );
      },
    },
  });

  it("restores an archived policy from the archived tab", async () => {
    replySlaReads([archivedPolicy]);
    api.reply({ ...archivedPolicy, archivedAt: null });
    api.reply(
      listSlaPoliciesFixture.ok({
        items: [{ ...archivedPolicy, archivedAt: null }],
      }),
    );
    const view = renderPage(SettingsConversationsSlasPage, meta);
    fireEvent.click(await view.findByRole("tab", { name: "Archived (1)" }));
    fireEvent.click(await view.findByRole("button", { name: "Restore" }));
    await waitFor(() =>
      expect(api.calls("restoreQuillsSlaPolicy")).toHaveLength(1),
    );
  });

  it("creates a new SLA policy from the dialog", async () => {
    replySlaReads([]);
    const created = createSlaPolicyFixture.ok({
      id: "sla_3",
      name: "Standard SLA",
      firstResponseTargetSecs: 1800,
    });
    api.reply(created);
    api.reply(listSlaPoliciesFixture.ok({ items: [created] }));
    const view = renderPage(SettingsConversationsSlasPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "New policy" }));
    const dialog = await view.findByRole("dialog", {
      name: "Create SLA policy",
    });
    fireEvent.change(within(dialog).getByLabelText("Policy name"), {
      target: { value: "Standard SLA" },
    });
    fireEvent.change(
      within(dialog).getByLabelText("First response Duration value"),
      { target: { value: "30" } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(api.calls("createQuillsSlaPolicy")).toHaveLength(1),
    );
    expect(await view.findByText("Standard SLA")).toBeVisible();
  });
});
