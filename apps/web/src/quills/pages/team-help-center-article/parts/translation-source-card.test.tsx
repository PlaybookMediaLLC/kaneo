import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { TranslationSourceCard } from "./translation-source-card";

describe("TranslationSourceCard", () => {
  it("renders source article title, description, and markdown body", () => {
    const source = {
      ...getHelpCenterArticleFixture.ok(),
      title: "Billing Guide",
      description: "Overview of invoices",
      content: "Pay with **card**.",
    };
    const { getByText } = renderComponent(
      <TranslationSourceCard source={source} />,
    );
    expect(getByText("Billing Guide")).toBeInTheDocument();
    expect(getByText("Overview of invoices")).toBeInTheDocument();
    expect(getByText("card")).toBeInTheDocument();
  });
});
