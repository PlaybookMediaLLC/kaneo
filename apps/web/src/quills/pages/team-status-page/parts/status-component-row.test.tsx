import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listStatusComponentsFixture } from "../../../api/team/list-status-components.fixture";
import { renderComponent } from "../../../test/render";
import { StatusComponentRow } from "./status-component-row";

describe("StatusComponentRow", () => {
  it("renders component and invokes move and delete actions", () => {
    const onMove = vi.fn();
    const onDelete = vi.fn();
    const tree = listStatusComponentsFixture.ok();
    const item = tree.groups[0]?.components[0] ?? tree.ungrouped[0];
    if (!item) return;
    const view = renderComponent(
      <StatusComponentRow
        component={item}
        canMoveUp
        canMoveDown
        canManage
        onStatusChange={() => {}}
        onMove={onMove}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /Move up/i }));
    expect(onMove).toHaveBeenCalledWith(-1);
    fireEvent.click(view.getByRole("button", { name: /Delete/i }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
