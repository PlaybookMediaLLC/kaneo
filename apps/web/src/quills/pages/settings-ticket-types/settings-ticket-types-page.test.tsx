import { createTicketStatusFixture } from "../../api/team/create-ticket-status.fixture";
import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createTicketTypeFixture } from "../../api/team/create-ticket-type.fixture";
import { getTicketStageLabelsFixture } from "../../api/team/get-ticket-stage-labels.fixture";
import { listTicketTypesFixture } from "../../api/team/list-ticket-types.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { fill, press, choose } from "../../test/actions";
import { meta } from "./meta";
import { SettingsTicketTypesPage } from "./settings-ticket-types-page";

const example = createTicketTypeFixture.ok({
  name: "Billing",
  color: "#102234",
  intakeVisible: true,
});
const list = (items: (typeof example)[]) =>
  listTicketTypesFixture.ok({ items });

describe("SettingsTicketTypesPage", () => {
  describePageContract(meta, SettingsTicketTypesPage, {
    loading: {
      prepare: () => {
        mockApi().defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        mockApi().fail();
      },
    },
    empty: {
      prepare: () => {
        mockApi().reply(list([]));
      },
      assert: async (view) => {
        await view.findByText("No ticket types yet");
      },
    },
    ready: {
      prepare: () => {
        mockApi().reply(list([example]));
      },
      assert: async (view) => {
        await view.findByText("Billing");
      },
    },
    done: {
      prepare: () => {
        const api = mockApi();
        api.reply(list([example]));
        const archived = { ...example, archived: true };
        api.reply(archived);
        api.reply(list([archived]));
      },
      act: async (view) => {
        fireEvent.click(await view.findByText("Archive"));
      },
      assert: async (view) => {
        await view.findByText("Restore");
      },
    },
  });
  it("creates a required dropdown with ordered choices and previews it", async () => {
    const api = mockApi();
    api.reply(list([]));
    api.reply(example);
    api.reply(list([example]));
    const view = renderPage(SettingsTicketTypesPage, meta);
    fireEvent.click(await view.findByText("Add ticket type"));
    fill("Name", "Billing");
    press("Add field");
    fill("Field label", "Plan");
    fill("Field key", "plan");
    await choose("Field type", "Dropdown");
    await view.findByLabelText("Options, one per line");
    fill("Options, one per line", "Monthly\nYearly");
    fireEvent.click(view.getByRole("checkbox", { name: "Required" }));
    expect(
      view.getByRole("combobox", { name: "Plan (required)" }),
    ).toBeDisabled();
    press("Save changes");
    await waitFor(() =>
      expect(api.calls("createQuillsTicketType")).toHaveLength(1),
    );
    expect(await api.calls("createQuillsTicketType")[0]!.json()).toMatchObject({
      name: "Billing",
      category: "customer",
      intakeVisible: true,
      fields: [
        {
          key: "plan",
          required: true,
          visibleToCustomer: true,
          order: 0,
          options: ["Monthly", "Yearly"],
        },
      ],
    });
    await view.findByText("Billing");
  });
  it("restores archived types and protects live defaults", async () => {
    const api = mockApi();
    api.reply(list([{ ...example, archived: true }]));
    api.reply(example);
    api.reply(list([{ ...example, isDefault: true }]));
    const view = renderPage(SettingsTicketTypesPage, meta);
    fireEvent.click(await view.findByText("Restore"));
    await view.findByText("Edit");
    expect(api.calls("restoreQuillsTicketType")).toHaveLength(1);
    expect(view.queryByText("Archive")).toBeNull();
  });
  it("saves every stage label together", async () => {
    const api = mockApi();
    api.reply(list([]));
    const labels = getTicketStageLabelsFixture.ok();
    api.reply(labels);
    api.reply(labels);
    api.reply(labels);
    const view = renderPage(SettingsTicketTypesPage, meta);
    await view.findByText("No ticket types yet");
    press("Stage labels");
    await view.findByLabelText("Received");
    fill("Received", "Queued");
    press("Save changes");
    await waitFor(() =>
      expect(api.calls("setQuillsTicketStageLabels")).toHaveLength(1),
    );
    expect(await api.calls("setQuillsTicketStageLabels")[0]!.json()).toEqual({
      ...labels,
      received: "Queued",
    });
  });
  it("reorders only statuses in the same category and retains every ID", async () => {
    const api = mockApi();
    api.reply(list([]));
    const open = createTicketStatusFixture.ok({
      id: "a",
      name: "New",
      isDefault: true,
    });
    const next = { ...open, id: "b", name: "Assigned", isDefault: false };
    const closed = {
      ...open,
      id: "c",
      name: "Done",
      category: "closed" as const,
    };
    api.reply({ items: [open, next, closed] });
    api.reply({ items: [next, open, closed] });
    api.reply({ items: [next, open, closed] });
    const view = renderPage(SettingsTicketTypesPage, meta);
    await view.findByText("No ticket types yet");
    press("Statuses");
    await view.findByText("Assigned");
    const down = view.getAllByRole("button", { name: "Move down" });
    expect(down[1]).toBeDisabled();
    fireEvent.click(down[0]!);
    await waitFor(() =>
      expect(api.calls("reorderQuillsTicketStatuses")).toHaveLength(1),
    );
    expect(await api.calls("reorderQuillsTicketStatuses")[0]!.json()).toEqual({
      statusIds: ["b", "a", "c"],
    });
  });
  it("blocks direct access for members", async () => {
    const api = mockApi();
    const view = renderPage(SettingsTicketTypesPage, meta, {
      permissions: { manageSettings: false },
    });
    await view.findByRole("alert");
    expect(view.queryByText("Add ticket type")).toBeNull();
    expect(api.calls()).toHaveLength(0);
  });
});
