import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { choose, fill, press } from "../../test/actions";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsAutomationRulePage as Page } from "./settings-automation-rule-page";

const workflow = getWorkflowFixture.ok({
  id: "w1",
  name: "Refund triage",
  triggerType: "message.created",
  graph: {
    nodes: [
      { id: "t", type: "trigger" },
      {
        id: "tag",
        type: "action",
        action: { type: "add_tag", tagId: "refund" },
      },
    ],
    edges: [{ from: "t", to: "tag" }],
  },
});
function lookups(api: ReturnType<typeof mockApi>, deleted = false) {
  api.reply({ items: deleted ? [] : [{ id: "refund", name: "Refund" }] });
  api.reply({ teams: [{ id: "billing", name: "Billing" }] });
  api.reply({ items: [], nextOffset: null });
  api.reply({ items: [] });
}
function setup(rule = workflow) {
  const api = mockApi();
  api.reply(rule);
  lookups(api);
  return api;
}
const ready = {
  prepare: () => {
    setup();
  },
  assert: async (view: ReturnType<typeof renderPage>) => {
    expect(await view.findByLabelText("Rule name")).toHaveValue(workflow.name);
  },
};

describe("Automation rule editor", () => {
  describePageContract(meta, Page, {
    loading: {
      prepare: () => {
        const api = mockApi();
        api.defer(() => undefined);
        lookups(api);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        api.fail();
        lookups(api);
      },
    },
    ready,
    done: ready,
  });
  it.each([true, false])(
    "prevents a non-manager with update=%s from loading any rule",
    async (update) => {
      const api = mockApi();
      const view = renderPage(Page, meta, {
        permissions: { manageSettings: false, update },
      });
      expect(await view.findByRole("alert")).toHaveTextContent(/permission/i);
      expect(api.calls()).toHaveLength(0);
    },
  );
  it("creates a refund draft with the selected tag and team in order", async () => {
    const api = mockApi();
    lookups(api);
    api.reply(workflow);
    const view = renderPage(Page, meta, { params: { workflowId: "new" } });
    await view.findByLabelText("Rule name");
    fill("Rule name", "  Refund triage  ");
    press("Add condition");
    fill("Value", "refund");
    press("Add action");
    await choose("Tag", "Refund");
    press("Add action");
    fireEvent.click(view.getAllByRole("combobox", { name: "Action type" })[1]);
    const assign = await view.findByRole("option", { name: "Assign team" });
    fireEvent.pointerDown(assign);
    fireEvent.mouseDown(assign);
    fireEvent.pointerUp(assign);
    fireEvent.mouseUp(assign);
    fireEvent.click(assign, { detail: 1 });
    await choose("Team", "Billing");
    press("Save draft");
    await waitFor(() =>
      expect(api.calls("createQuillsWorkflow")).toHaveLength(1),
    );
    const body = await api.calls("createQuillsWorkflow")[0].json();
    expect(body).toMatchObject({
      name: "Refund triage",
      triggerType: "message.created",
      graph: {
        nodes: [
          { type: "trigger" },
          {
            type: "condition",
            condition: {
              all: [{ field: "message.body", op: "contains", value: "refund" }],
            },
          },
          { type: "action", action: { type: "add_tag", tagId: "refund" } },
          {
            type: "action",
            action: { type: "assign_team", teamId: "billing" },
          },
        ],
      },
    });
    expect(body.graph.edges).toHaveLength(3);
  });
  it("preserves unsaved changes across a failed version check and retry", async () => {
    const api = setup();
    const view = renderPage(Page, meta);
    await view.findByLabelText("Rule name");
    fill("Rule name", "Pending");
    api.fail();
    press("Save draft");
    const retry = await view.findByRole("button", { name: "Try again" });
    expect(view.getByLabelText("Rule name")).toHaveValue("Pending");
    expect(api.calls("updateQuillsWorkflow")).toHaveLength(0);
    api.reply(workflow);
    fireEvent.click(retry);
    await waitFor(() =>
      expect(view.queryByRole("button", { name: "Try again" })).toBeNull(),
    );
    expect(view.getByLabelText("Rule name")).toHaveValue("Pending");
    api.reply(workflow);
    const updated = { ...workflow, name: "Pending" };
    api.reply(updated);
    api.reply(updated);
    press("Save draft");
    await waitFor(() =>
      expect(api.calls("updateQuillsWorkflow")).toHaveLength(1),
    );
    expect(await api.calls("updateQuillsWorkflow")[0].json()).toMatchObject({
      name: "Pending",
      graph: workflow.graph,
    });
  });
  it("hides the cached rule and prevents saving when the server revokes access", async () => {
    const api = setup();
    const view = renderPage(Page, meta);
    await view.findByLabelText("Rule name");
    fill("Rule name", "Pending");
    api.reply({}, 403);
    press("Save draft");
    await waitFor(() =>
      expect(view.getByRole("alert")).toHaveTextContent(/permission/i),
    );
    expect(view.queryByLabelText("Rule name")).toBeNull();
    expect(view.queryByText(workflow.name)).toBeNull();
    expect(api.calls("updateQuillsWorkflow")).toHaveLength(0);
  });
  it("keeps a conflicting local rename visible without overwriting a newer version", async () => {
    const api = setup();
    const view = renderPage(Page, meta);
    await view.findByLabelText("Rule name");
    fill("Rule name", "Local name");
    api.reply({
      ...workflow,
      name: "Remote name",
      updatedAt: "2026-12-15T00:00:00.000Z",
    });
    press("Save draft");
    expect(await view.findByText("Local name")).toBeVisible();
    expect(view.getByText("Remote name")).toBeVisible();
    expect(api.calls("updateQuillsWorkflow")).toHaveLength(0);
  });
  it("keeps server validation at the rejected step and the unsaved name intact", async () => {
    const api = setup();
    api.reply(workflow);
    api.reply(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        issues: [
          {
            path: "body.graph.nodes.1.action.tagId",
            code: "invalid_format",
            message: "server text",
          },
        ],
      },
      422,
    );
    const view = renderPage(Page, meta);
    await view.findByLabelText("Rule name");
    fill("Rule name", "Revised");
    press("Save draft");
    expect(await view.findByText(/server rejected this step/i)).toBeVisible();
    expect(view.getByLabelText("Rule name")).toHaveValue("Revised");
    expect(view.queryByText(/server text/)).toBeNull();
  });
  it("rechecks action targets when another manager deleted one before publish", async () => {
    const api = setup();
    api.reply(workflow);
    api.reply({}, 404);
    lookups(api, true);
    const view = renderPage(Page, meta);
    fireEvent.click(await view.findByRole("button", { name: "Publish" }));
    expect(
      await view.findByText("Choose an available conversation tag."),
    ).toBeVisible();
    expect(api.calls("publishQuillsWorkflow")).toHaveLength(1);
  });
  it("previews a saved rule in place without mutating the conversation", async () => {
    const api = setup();
    api.reply({
      items: [{ id: "c1", subject: "Receipt", visibility: "shared" }],
      hasMore: false,
    });
    api.reply({
      status: "completed",
      actions: [{ type: "add_tag", tagId: "refund" }],
    });
    const view = renderPage(Page, meta);
    fireEvent.click(
      await view.findByRole("button", { name: "Test on a conversation" }),
    );
    fireEvent.click(await view.findByRole("option", { name: "Receipt" }));
    expect(await view.findByText("In preview")).toBeVisible();
    expect(view.getByText("Tag Refund")).toBeVisible();
    expect(api.calls("previewQuillsWorkflow")[0].url).toContain(
      "conversationId=c1",
    );
    expect(api.calls().every((request) => request.method === "GET")).toBe(true);
    fill("Rule name", "New name");
    expect(view.queryByText("In preview")).toBeNull();
  });
  it("requires pausing a live rule before saving a change", async () => {
    const api = setup({ ...workflow, status: "live" });
    const paused = { ...workflow, status: "paused" };
    api.reply(paused);
    api.reply(paused);
    const view = renderPage(Page, meta);
    const pause = await view.findByRole("button", { name: "Pause" });
    expect(view.queryByLabelText("Rule name")).toBeNull();
    fireEvent.click(pause);
    expect(await view.findByRole("button", { name: "Publish" })).toBeEnabled();
    expect(view.getByLabelText("Rule name")).toHaveValue(workflow.name);
    expect(api.calls("pauseQuillsWorkflow")).toHaveLength(1);
  });
});

it("clears the version drawer and cached rule if restore is denied", async () => {
  const api = setup();
  api.reply({
    versions: [
      {
        id: "v1",
        name: "Earlier",
        triggerType: "message.created",
        createdAt: "2026-12-15T00:00:00Z",
        nodeCount: 1,
        edgeCount: 0,
      },
    ],
  });
  api.reply(workflow);
  api.reply({}, 403);
  api.reply({}, 403);
  api.reply({}, 403);
  const view = renderPage(Page, meta);
  fireEvent.click(await view.findByRole("button", { name: "Versions" }));
  fireEvent.click(
    await view.findByRole("button", { name: /Options for the version/ }),
  );
  fireEvent.click(await view.findByRole("menuitem", { name: "Restore" }));
  fireEvent.click(
    within(await view.findByRole("alertdialog")).getByRole("button", {
      name: "Restore",
    }),
  );
  await waitFor(() => expect(view.queryByLabelText("Rule name")).toBeNull());
  expect(await view.findByRole("alert")).toHaveTextContent(/permission/i);
  expect(view.queryByText("Earlier")).toBeNull();
  expect(view.queryByText(workflow.name)).toBeNull();
  expect(api.calls("getQuillsWorkflow")).toHaveLength(3);
});
