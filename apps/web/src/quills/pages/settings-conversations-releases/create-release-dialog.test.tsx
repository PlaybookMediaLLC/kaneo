import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { CreateReleaseDialog } from "./create-release-dialog";

describe("CreateReleaseDialog", () => {
  it("submits trimmed release name and optional notes", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <CreateReleaseDialog
        open
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(view.getByLabelText("Release name"), {
      target: { value: "  Billing update  " },
    });
    fireEvent.change(view.getByLabelText("Release notes (optional)"), {
      target: { value: "  Added refund skill  " },
    });
    fireEvent.click(view.getByRole("button", { name: "Create draft" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Billing update",
        notes: "Added refund skill",
      }),
    );
  });

  it("blocks empty release names and closes on cancel", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <CreateReleaseDialog
        open
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(view.getByRole("alert")).toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
