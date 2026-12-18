import { describe } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { RedirectRuleForm } from "./redirect-rule-form";

describe("RedirectRuleForm", () => {
  describeFormContract({
    render: (onSubmit) =>
      renderComponent(
        <RedirectRuleForm
          publishedArticles={[{ id: "art_1", label: "Reset password" }]}
          publicCategories={[{ id: "cat_1", label: "Account" }]}
          onSubmit={onSubmit}
        />,
      ),
    fieldName: /old path/i,
    issuePath: "path",
    submitName: /add redirect/i,
    validValue: "/old-guide",
    expectedValues: {
      path: "/old-guide",
      targetType: "article",
      targetId: "art_1",
    },
  });
});
