import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getWorkflowEffectivenessFixture } from "../../api/team/get-workflow-effectiveness.fixture";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { renderComponent } from "../../test/render";
import { WorkflowListPanel } from "./workflow-list-panel";

describe("WorkflowListPanel", () => {
  it("renders effectiveness totals, changes window days, and triggers row actions", () => {
    const onDaysChange = vi.fn();
    const onPublish = vi.fn();
    const onSelect = vi.fn();
    const wf = getWorkflowFixture.ok({
      id: "wf_1",
      name: "Priority triage",
      status: "draft",
      triggerType: "message.created",
    });
    const view = renderComponent(
      <WorkflowListPanel
        workflows={[wf]}
        selectedId="wf_1"
        effectiveness={getWorkflowEffectivenessFixture.ok({
          workflows: [
            {
              workflowId: "wf_1",
              started: 10,
              completed: 8,
              interrupted: 2,
            },
          ],
        })}
        effectivenessDays={7}
        canManage
        busy={false}
        onSelect={onSelect}
        onMove={vi.fn()}
        onPublish={onPublish}
        onPause={vi.fn()}
        onDelete={vi.fn()}
        onDaysChange={onDaysChange}
      />,
    );
    expect(view.getByText("Started: 10")).toBeVisible();
    expect(view.getByText("Completed: 8")).toBeVisible();
    expect(view.getByText("Interrupted: 2")).toBeVisible();
    expect(view.getByText("· 8/10")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "30d" }));
    expect(onDaysChange).toHaveBeenCalledWith(30);
    fireEvent.click(view.getByRole("button", { name: "Publish" }));
    expect(onPublish).toHaveBeenCalledWith(wf);
  });
});
