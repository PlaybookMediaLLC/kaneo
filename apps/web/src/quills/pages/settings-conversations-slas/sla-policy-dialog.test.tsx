import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SlaPolicyDialog } from "./sla-policy-dialog";

describe("SlaPolicyDialog", () => {
  it("validates name and targets before submitting payload", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <SlaPolicyDialog
        open
        policy={null}
        officeHoursEnabled={false}
        saving={false}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    expect(await view.findByRole("alert")).toHaveTextContent(
      "Enter a policy name",
    );

    fireEvent.change(view.getByLabelText("Policy name"), {
      target: { value: "Gold SLA" },
    });
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    expect(await view.findByRole("alert")).toHaveTextContent(
      "Set at least one SLA target.",
    );

    fireEvent.change(view.getByLabelText("First response Duration value"), {
      target: { value: "15" },
    });
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Gold SLA",
          firstResponseTargetSecs: 900,
          pauseOnSnooze: true,
          pauseOnPending: true,
        }),
      ),
    );
  });
});
