import { fireEvent, within, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsAutomationPage as Page } from "./settings-automation-page";

const workflow = getWorkflowFixture.ok({
  name: "Routing",
  triggerType: "message.created",
  status: "paused",
  graph: {
    nodes: [
      { id: "t", type: "trigger" },
      {
        id: "team",
        type: "action",
        action: { type: "assign_team", teamId: "billing" },
      },
    ],
    edges: [{ from: "t", to: "team" }],
  },
});
function setup() {
  const api = mockApi();
  api.reply({ workflows: [workflow] });
  api.reply({
    workflows: [
      { workflowId: workflow.id, started: 5, completed: 3, interrupted: 2 },
    ],
  });
  api.reply({ items: [] });
  api.reply({ teams: [{ id: "billing", name: "Billing" }] });
  api.reply({ items: [], nextOffset: null });
  api.reply({ items: [] });
  api.reply({ runs: [] });
  return api;
}
async function confirmDelete(
  api: ReturnType<typeof setup>,
  view: ReturnType<typeof renderPage>,
) {
  fireEvent.click(
    await view.findByRole("button", { name: "Options for Routing" }),
  );
  fireEvent.click(await view.findByRole("menuitem", { name: "Delete rule" }));
  const dialog = await view.findByRole("alertdialog");
  expect(api.calls("deleteQuillsWorkflow")).toHaveLength(0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete rule" }));
  await waitFor(() =>
    expect(api.calls("deleteQuillsWorkflow")).toHaveLength(1),
  );
}
const ready = {
  prepare: () => {
    setup();
  },
  assert: async (view: ReturnType<typeof renderPage>) => {
    expect(
      await view.findByText("Message created → Assign Billing"),
    ).toBeVisible();
    expect(await view.findByText("Never run")).toBeVisible();
    expect(view.getByText("Paused")).toBeVisible();
    expect(view.getByText("2 interrupted")).toHaveClass("text-destructive");
  },
};
describe("Automation rules", () => {
  describePageContract(meta, Page, {
    loading: {
      prepare: () => {
        const api = mockApi();
        api.defer(() => undefined);
        api.reply({ workflows: [] });
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        api.fail();
        api.reply({ workflows: [] });
      },
    },
    ready,
    done: ready,
  });
  it.each([true, false])(
    "withholds rules from non-managers with update=%s",
    async (update) => {
      const api = mockApi();
      const view = renderPage(Page, meta, {
        permissions: { manageSettings: false, update },
      });
      expect(await view.findByRole("alert")).toHaveTextContent(/permission/i);
      expect(view.queryByRole("button", { name: "New rule" })).toBeNull();
      expect(api.calls()).toHaveLength(0);
    },
  );
  it("offers creation but no directory or last-run requests in an empty workspace", async () => {
    const api = mockApi();
    api.reply({ workflows: [] });
    api.reply({ workflows: [] });
    const view = renderPage(Page, meta);
    expect(await view.findByText("No automation rules yet.")).toBeVisible();
    expect(view.getByRole("button", { name: "New rule" })).toBeEnabled();
    expect(
      view.getByRole("link", { name: "Open the graph editor" }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("/settings/conversations/workflows"),
    );
    expect(api.calls()).toHaveLength(2);
  });
  it("removes a deleted rule without refetching its run history", async () => {
    const api = setup();
    api.reply({ id: workflow.id });
    api.reply({ workflows: [] });
    api.reply({ workflows: [] });
    const view = renderPage(Page, meta);
    expect(await view.findByText("Never run")).toBeVisible();
    await confirmDelete(api, view);
    expect(await view.findByText("No automation rules yet.")).toBeVisible();
    expect(api.calls("listQuillsWorkflowRuns")).toHaveLength(1);
  });
  it("requires a confirmation before deleting and respects the server response", async () => {
    const api = setup();
    api.reply({ message: "Denied" }, 403);
    api.reply({ message: "Denied" }, 403);
    const view = renderPage(Page, meta);
    await confirmDelete(api, view);
    await waitFor(() =>
      expect(api.calls("listQuillsWorkflows")).toHaveLength(2),
    );
    expect(await view.findByRole("alert")).toHaveTextContent(/permission/i);
    expect(view.queryByText("Routing")).toBeNull();
  });
});
