import { fireEvent, within } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../test/render";
import { BulkDialog } from "./bulk-dialog";

it("dismisses deletion without side effects and confirms only on explicit selection", async () => {
  const dismiss = vi.fn(),
    run = vi.fn();
  const modal = () =>
    teamElement(
      <BulkDialog
        menu="delete"
        kind="spam"
        canDelete
        count={3}
        dismiss={dismiss}
        show={vi.fn()}
        run={run}
      />,
    );
  const view = renderComponent(modal());
  const dialog = within(await view.findByRole("alertdialog"));
  expect(dialog.getByText(/Permanently delete 3/)).toBeVisible();
  fireEvent.click(dialog.getByRole("button", { name: /cancel/i }));
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(run).not.toHaveBeenCalled();
  view.unmount();
  const next = renderComponent(modal());
  fireEvent.click(
    within(await next.findByRole("alertdialog")).getByRole("button", {
      name: "Delete forever",
    }),
  );
  expect(run).toHaveBeenCalledExactlyOnceWith({ type: "delete" });
});
