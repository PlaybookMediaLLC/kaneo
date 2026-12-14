import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowCreateDialog } from "./workflow-create-dialog";

describe("WorkflowCreateDialog", () => {
  it("submits trimmed name with default trigger", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <WorkflowCreateDialog
        open
        saving={false}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    const submit = view.getByRole("button", { name: "Create" });
    expect(submit).toBeDisabled();
    fireEvent.change(view.getByLabelText("Workflow name"), {
      target: { value: "  Route refund  " },
    });
    expect(submit).not.toBeDisabled();
    fireEvent.click(submit);
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Route refund",
        triggerType: "message.created",
      }),
    );
  });
});
