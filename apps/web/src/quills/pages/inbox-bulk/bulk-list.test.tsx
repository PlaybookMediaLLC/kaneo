import { fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { BulkList } from "./bulk-list";
import { SelectRow } from "./select-row";
import type { ListKind } from "./bulk-types";
import { ShortcutListener, toast } from "../../ui/upstream";

const rows = Array.from({ length: 20 }, (_, i) => ({
  id: "c" + i,
  label: "Issue " + i,
}));
function renderList(kind: ListKind, manageSettings = false) {
  return renderComponent(
    teamElement(
      <>
        <ShortcutListener />
        <BulkList kind={kind} scope="open" rows={rows} active="c2">
          {rows.map(({ id, label }) => (
            <SelectRow id={id} name={label} key={id}>
              <span>{label}</span>
            </SelectRow>
          ))}
        </BulkList>
      </>,
      { manageSettings },
    ),
  );
}
describe("bulk selection", () => {
  it("keeps failure names within the original workspace after a delayed response", async () => {
    const api = mockApi();
    let release = () => {};
    api.defer(({ resolve }) => {
      release = () =>
        resolve({
          changedIds: [],
          failures: [{ id: "c0", reason: "required_attributes" }],
        });
    });
    const notify = vi.spyOn(toast, "error");
    const view = renderList("conversations");
    try {
      fireEvent.click(view.getByRole("checkbox", { name: "Select Issue 0" }));
      fireEvent.click(view.getByRole("button", { name: "Bulk actions" }));
      fireEvent.click(await view.findByText("Close"));
      await waitFor(() => expect(api.calls()).toHaveLength(1));
      view.rerender(teamElement(<div />, {}, "workspace_other"));
      release();
      await waitFor(() =>
        expect(notify).toHaveBeenCalledWith("0 succeeded, 1 failed"),
      );
      expect(view.queryByText(/Issue 0/)).toBeNull();
    } finally {
      notify.mockRestore();
    }
  });
  it("posts exactly one batch and retains only the failed conversations", async () => {
    const api = mockApi();
    api.reply({
      action: "close",
      count: 20,
      firstId: "c0",
      changedIds: rows.slice(0, 18).map((r) => r.id),
      failures: rows
        .slice(18)
        .map((r) => ({ id: r.id, reason: "required_attributes" })),
    });
    const view = renderList("conversations");
    fireEvent.click(view.getByRole("checkbox", { name: /Select up to 20/ }));
    fireEvent.click(view.getByRole("button", { name: "Bulk actions" }));
    fireEvent.click(await view.findByText("Close"));
    await waitFor(() => expect(api.calls()).toHaveLength(1));
    expect(await api.calls("bulkQuillsUpdateConversations")[0]!.json()).toEqual(
      {
        conversationIds: rows.map((r) => r.id),
        action: { type: "close" },
        allowPartial: true,
      },
    );
    await waitFor(() =>
      expect(view.getAllByRole("checkbox", { checked: true })).toHaveLength(2),
    );
    expect(
      view.getByRole("checkbox", { name: "Select Issue 19" }),
    ).toBeChecked();
    expect(
      view.getByRole("checkbox", { name: "Select Issue 18" }),
    ).toBeChecked();
  });
  it("selects with X, extends with shift, and clears on Escape", () => {
    const view = renderList("tickets");
    fireEvent.keyDown(document.body, { key: "x", code: "KeyX" });
    expect(
      view.getByRole("checkbox", { name: "Select Issue 2" }),
    ).toBeChecked();
    fireEvent.click(view.getByRole("checkbox", { name: "Select Issue 6" }), {
      shiftKey: true,
    });
    expect(view.getAllByRole("checkbox", { checked: true })).toHaveLength(5);
    fireEvent.keyDown(document.body, {
      key: "ArrowDown",
      code: "ArrowDown",
      shiftKey: true,
    });
    expect(
      view.getByRole("checkbox", { name: "Select Issue 7" }),
    ).toBeChecked();
    fireEvent.keyDown(document.body, { key: "Escape", code: "Escape" });
    expect(view.queryByRole("button", { name: "Bulk actions" })).toBeNull();
  });
  it.each([false, true])(
    "requires admin permission before a counted spam deletion (%s)",
    async (admin) => {
      const api = mockApi();
      const view = renderList("spam", admin);
      fireEvent.click(view.getByRole("checkbox", { name: /Select up to 20/ }));
      fireEvent.click(view.getByRole("button", { name: "Bulk actions" }));
      await view.findByText("Restore from spam");
      if (admin) {
        fireEvent.click(view.getByText("Delete forever"));
        await view.findByText(/Permanently delete 20/);
      } else expect(view.queryByText("Delete forever")).toBeNull();
      expect(api.calls()).toHaveLength(0);
    },
  );
});
