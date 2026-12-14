import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcCategoryDialog } from "./hc-category-dialog";

describe("HcCategoryDialog", () => {
  it("submits trimmed category values", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <HcCategoryDialog
        open
        editing={null}
        categories={[]}
        busy={false}
        onOpenChange={() => {}}
        onSave={onSave}
      />,
    );
    fireEvent.change(view.getByLabelText(/Name/i), {
      target: { value: "Billing" },
    });
    fireEvent.click(view.getByRole("button", { name: /^Save$/i }));
    expect(onSave).toHaveBeenCalledWith({
      name: "Billing",
      slug: undefined,
      description: null,
      parentId: null,
      isPublic: true,
    });
  });
});
