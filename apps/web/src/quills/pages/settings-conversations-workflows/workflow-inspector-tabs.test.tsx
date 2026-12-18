import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listWorkflowRunEventsFixture } from "../../api/team/list-workflow-run-events.fixture";
import { listWorkflowRunsFixture } from "../../api/team/list-workflow-runs.fixture";
import { listWorkflowVersionsFixture } from "../../api/team/list-workflow-versions.fixture";
import { previewWorkflowFixture } from "../../api/team/preview-workflow.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { WorkflowInspectorTabs } from "./workflow-inspector-tabs";

const renderTabs = (onVersionRestored = vi.fn()) =>
  renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions: {
          read: true,
          create: true,
          update: true,
          delete: true,
          manageSettings: true,
        },
      }}
    >
      <WorkflowInspectorTabs
        workspaceId="workspace_test_1"
        workflowId="wf_1"
        canManage
        onVersionRestored={onVersionRestored}
      />
    </TeamRuntimeProvider>,
  );

describe("WorkflowInspectorTabs", () => {
  it("runs a dry-run preview and renders actions", async () => {
    const api = mockApi();
    api.reply(
      previewWorkflowFixture.ok({
        status: "completed",
        actions: [{ type: "close" }],
      }),
    );
    const view = renderTabs();
    fireEvent.change(view.getByLabelText("Conversation ID"), {
      target: { value: "conv_123" },
    });
    fireEvent.click(view.getByRole("button", { name: "Run preview" }));
    expect(await view.findByText("Completed")).toBeVisible();
    expect(view.getByText("Close conversation")).toBeVisible();
    expect(api.calls("previewQuillsWorkflow")).toHaveLength(1);
  });

  it("loads versions and restores one on click", async () => {
    const api = mockApi();
    const onVersionRestored = vi.fn();
    api.reply(
      listWorkflowVersionsFixture.ok({
        versions: [
          {
            id: "ver_1",
            name: "v1",
            triggerType: "conversation.created",
            nodeCount: 2,
            edgeCount: 1,
            createdBy: "user_1",
            createdByName: "Alice",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    api.reply({ id: "wf_1" });
    api.reply(listWorkflowVersionsFixture.ok({ versions: [] }));
    const view = renderTabs(onVersionRestored);
    fireEvent.click(view.getByRole("tab", { name: "Versions" }));
    fireEvent.click(await view.findByRole("button", { name: "Restore" }));
    await waitFor(() => expect(onVersionRestored).toHaveBeenCalledTimes(1));
  });

  it("loads runs and displays events when a run is selected", async () => {
    const api = mockApi();
    api.reply(
      listWorkflowRunsFixture.ok({
        runs: [
          {
            id: "run_1",
            state: "done",
            conversationId: null,
            startedAt: "2026-01-01T00:00:00.000Z",
            endedAt: null,
          },
        ],
      }),
    );
    api.reply(
      listWorkflowRunEventsFixture.ok({
        events: [
          {
            at: "2026-01-01T00:00:01.000Z",
            kind: "action.executed",
          },
        ],
      }),
    );
    const view = renderTabs();
    fireEvent.click(view.getByRole("tab", { name: "Runs" }));
    fireEvent.click(await view.findByRole("button", { name: /run_1/i }));
    expect(await view.findByText("action.executed")).toBeVisible();
  });
});
