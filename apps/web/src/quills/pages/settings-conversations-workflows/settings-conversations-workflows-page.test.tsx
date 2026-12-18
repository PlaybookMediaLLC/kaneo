import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getWorkflowEffectivenessFixture } from "../../api/team/get-workflow-effectiveness.fixture";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { listConversationTagsFixture } from "../../api/team/list-conversation-tags.fixture";
import { listPrincipalsFixture } from "../../api/team/list-principals.fixture";
import { listTeamsFixture } from "../../api/team/list-teams.fixture";
import { listWorkflowsFixture } from "../../api/team/list-workflows.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsWorkflowsPage } from "./settings-conversations-workflows-page";

const billingWorkflow = getWorkflowFixture.ok({
  id: "wf_1",
  name: "Route billing",
  status: "draft",
  triggerType: "message.created",
  graph: {
    nodes: [{ id: "trigger", type: "trigger" }],
    edges: [],
  },
});

let api: ReturnType<typeof mockApi>;
const replyWorkflowReads = (workflows = [billingWorkflow]) => {
  api = mockApi();
  api.reply(listWorkflowsFixture.ok({ workflows }));
  api.reply(getWorkflowEffectivenessFixture.ok());
  api.reply(listPrincipalsFixture.ok());
  api.reply(listTeamsFixture.ok());
  api.reply(listConversationTagsFixture.ok());
};

describe("SettingsConversationsWorkflowsPage", () => {
  describePageContract(meta, SettingsConversationsWorkflowsPage, {
    loading: {
      prepare: () => {
        const m = mockApi();
        m.defer(() => undefined);
        m.defer(() => undefined);
        m.defer(() => undefined);
        m.defer(() => undefined);
        m.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const m = mockApi();
        m.fail();
        m.reply(getWorkflowEffectivenessFixture.ok());
        m.reply(listPrincipalsFixture.ok());
        m.reply(listTeamsFixture.ok());
        m.reply(listConversationTagsFixture.ok());
      },
    },
    ready: {
      prepare: () => replyWorkflowReads(),
      assert: async (view) => {
        expect(await view.findByText("Route billing")).toBeVisible();
        expect(view.getByText("Workflow DAG")).toBeVisible();
      },
    },
    done: {
      prepare: () => {
        replyWorkflowReads();
        api.reply({ ...billingWorkflow, status: "live" });
        api.reply(
          listWorkflowsFixture.ok({
            workflows: [{ ...billingWorkflow, status: "live" }],
          }),
        );
      },
      act: async (view) => {
        const publishButtons = await view.findAllByRole("button", {
          name: "Publish",
        });
        fireEvent.click(publishButtons[0]!);
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("publishQuillsWorkflow")).toHaveLength(1),
        );
      },
    },
  });

  it("creates a new draft workflow via the create dialog", async () => {
    replyWorkflowReads([]);
    const created = getWorkflowFixture.ok({
      id: "wf_2",
      name: "Escalate VIP",
      triggerType: "message.created",
      graph: { nodes: [{ id: "trigger", type: "trigger" }], edges: [] },
    });
    api.reply(created);
    api.reply(listWorkflowsFixture.ok({ workflows: [created] }));
    const view = renderPage(SettingsConversationsWorkflowsPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "New workflow" }));
    const dialog = await view.findByRole("dialog", { name: "Create workflow" });
    fireEvent.change(within(dialog).getByLabelText("Workflow name"), {
      target: { value: "Escalate VIP" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(api.calls("createQuillsWorkflow")).toHaveLength(1),
    );
    expect(await view.findByText("Escalate VIP")).toBeVisible();
  });

  it("renders read-only note when user lacks manageSettings permission", async () => {
    replyWorkflowReads([]);
    const view = renderPage(SettingsConversationsWorkflowsPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(
      await view.findByText(
        "You need settings permission to change these settings.",
      ),
    ).toBeVisible();
    expect(view.queryByRole("button", { name: "New workflow" })).toBeNull();
  });

  it("does not flash read-only permission note while workflows are still loading", () => {
    const m = mockApi();
    for (let i = 0; i < 5; i += 1) m.defer(() => undefined);
    const view = renderPage(SettingsConversationsWorkflowsPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(
      view.queryByText(
        "You need settings permission to change these settings.",
      ),
    ).toBeNull();
  });
});
