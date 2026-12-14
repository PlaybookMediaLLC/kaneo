import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import {
  HcCategoryFields,
  ROOT_PARENT,
  type CategoryDraft,
} from "./hc-category-fields";

const draft: CategoryDraft = {
  name: "Billing",
  slug: "billing",
  description: "Invoices and plans",
  parentId: ROOT_PARENT,
  isPublic: true,
};

describe("HcCategoryFields", () => {
  it("renders category inputs and emits field patches", () => {
    const onPatch = vi.fn();
    const view = renderComponent(
      <HcCategoryFields
        draft={draft}
        parentItems={[{ value: ROOT_PARENT, label: "Top level" }]}
        onPatch={onPatch}
      />,
    );
    fireEvent.change(view.getByLabelText(/^Name$/i), {
      target: { value: "Payments" },
    });
    expect(onPatch).toHaveBeenCalledWith({ name: "Payments" });
    fireEvent.change(view.getByLabelText(/^Description$/i), {
      target: { value: "Card billing" },
    });
    expect(onPatch).toHaveBeenCalledWith({ description: "Card billing" });
  });
});
