import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../../api/team/get-workflow.fixture";
import { renderComponent } from "../../../test/render";
import { WorkflowDialogs } from "./workflow-dialogs";

describe("WorkflowDialogs", () => {
  it("confirms deleting a workflow", async () => {
    const onConfirmDelete = vi.fn(async () => undefined);
    const wf = getWorkflowFixture.ok({ id: "wf_1", name: "Auto triage" });
    const view = renderComponent(
      <WorkflowDialogs
        createOpen={false}
        deleting={wf}
        creating={false}
        deletingPending={false}
        onCreateOpenChange={vi.fn()}
        onCloseDelete={vi.fn()}
        onCreate={vi.fn(async () => undefined)}
        onConfirmDelete={onConfirmDelete}
      />,
    );
    expect(view.getByText("Delete workflow?")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onConfirmDelete).toHaveBeenCalledTimes(1));
  });
});
