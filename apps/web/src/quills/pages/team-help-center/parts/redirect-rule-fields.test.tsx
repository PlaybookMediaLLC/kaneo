import { useForm } from "react-hook-form";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { RedirectRuleFields } from "./redirect-rule-fields";
import type { RedirectRuleFormValues } from "./redirect-rule-form";

function Harness() {
  const form = useForm<RedirectRuleFormValues>({
    defaultValues: { path: "/old", targetType: "article", targetId: "art_1" },
  });
  return (
    <RedirectRuleFields
      form={form}
      publishedArticles={[{ id: "art_1", label: "Reset password" }]}
      publicCategories={[{ id: "cat_1", label: "Account" }]}
    />
  );
}

describe("RedirectRuleFields", () => {
  it("renders path input and target selectors", () => {
    const view = renderComponent(<Harness />);
    expect(view.getByLabelText(/old path/i)).toBeInTheDocument();
  });
});
