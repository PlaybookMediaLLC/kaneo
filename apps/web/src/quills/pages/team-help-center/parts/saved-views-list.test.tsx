import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { SavedViewsList } from "./saved-views-list";

describe("SavedViewsList", () => {
  it("applies and removes saved views", () => {
    const onApply = vi.fn();
    const onRemove = vi.fn();
    const { getByRole } = renderComponent(
      <SavedViewsList
        views={[
          { id: "v1", name: "Drafts", groupBy: "none", orderBy: "updated" },
        ]}
        onApplyView={onApply}
        onOpenSaveView={vi.fn()}
        onRemoveView={onRemove}
      />,
    );
    fireEvent.click(getByRole("button", { name: "Drafts" }));
    expect(onApply).toHaveBeenCalledOnce();
    fireEvent.click(getByRole("button", { name: /delete.*drafts/i }));
    expect(onRemove).toHaveBeenCalledWith("v1");
  });
});
