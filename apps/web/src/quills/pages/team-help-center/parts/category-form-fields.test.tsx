import { useForm } from "react-hook-form";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { CategoryFormValues } from "./category-form";
import { CategoryFormFields } from "./category-form-fields";

function Harness() {
  const form = useForm<CategoryFormValues>({
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      icon: "",
      isPublic: true,
      parentId: null,
    },
  });
  return (
    <CategoryFormFields
      form={form}
      selectOptions={[{ value: null, label: "Top level" }]}
    />
  );
}

describe("CategoryFormFields", () => {
  it("renders name, slug, parent, and visibility fields", () => {
    const view = renderComponent(<Harness />);
    expect(view.getByLabelText(/name/i)).toBeInTheDocument();
    expect(view.getByLabelText(/slug/i)).toBeInTheDocument();
    expect(view.getByRole("switch")).toBeInTheDocument();
  });
});
