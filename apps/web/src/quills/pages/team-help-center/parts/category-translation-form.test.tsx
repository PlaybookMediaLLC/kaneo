import { describe, vi } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { CategoryTranslationForm } from "./category-translation-form";

describe("CategoryTranslationForm", () => {
  describeFormContract({
    render: (onSubmit) =>
      renderComponent(
        <CategoryTranslationForm
          name=""
          description=""
          hasExisting={false}
          removing={false}
          onSubmit={onSubmit}
          onDelete={vi.fn()}
        />,
      ),
    fieldName: /name/i,
    issuePath: "name",
    submitName: /save translation/i,
    validValue: "Facturation",
    expectedValues: {
      name: "Facturation",
      description: "",
    },
  });
});
