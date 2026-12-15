import { describe } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { CategoryForm } from "./category-form";

describe("CategoryForm", () => {
  describeFormContract({
    render: (onSubmit) => renderComponent(<CategoryForm onSubmit={onSubmit} />),
    fieldName: /name/i,
    issuePath: "name",
    submitName: /save category/i,
    validValue: "Billing",
    expectedValues: {
      name: "Billing",
      slug: "",
      description: "",
      icon: "",
      isPublic: true,
      parentId: null,
    },
  });
});
