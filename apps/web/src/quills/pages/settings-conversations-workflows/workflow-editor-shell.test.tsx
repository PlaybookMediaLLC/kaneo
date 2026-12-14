import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { renderComponent } from "../../test/render";
import { WorkflowEditorShell } from "./workflow-editor-shell";

describe("WorkflowEditorShell", () => {
  it("marks workflow dirty on edit and invokes onSave with updated name", async () => {
    const onSave = vi.fn(async () => undefined);
    const wf = getWorkflowFixture.ok({
      id: "wf_1",
      name: "Initial workflow",
      triggerType: "message.created",
      graph: { nodes: [{ id: "trigger", type: "trigger" }], edges: [] },
    });
    const view = renderComponent(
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
        <WorkflowEditorShell
          workspaceId="workspace_test_1"
          workflow={wf}
          options={{ teammates: [], teams: [], tags: [] }}
          canManage
          saving={false}
          busy={false}
          onSave={onSave}
          onPublish={vi.fn()}
          onPause={vi.fn()}
          onVersionRestored={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.change(view.getByLabelText("Workflow name"), {
      target: { value: "Updated workflow" },
    });
    expect(view.getByText("Unsaved changes")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Updated workflow",
          triggerType: "message.created",
        }),
      ),
    );
  });
});
