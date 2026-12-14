import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcTranslationPickers } from "./hc-translation-pickers";

describe("HcTranslationPickers", () => {
  it("renders article and locale selectors with active values", () => {
    const view = renderComponent(
      <HcTranslationPickers
        articleItems={[{ value: "art_1", label: "Welcome guide" }]}
        localeItems={[{ value: "fr", label: "fr" }]}
        activeArticleId="art_1"
        activeLocale="fr"
        onArticleChange={vi.fn()}
        onLocaleChange={vi.fn()}
      />,
    );
    expect(view.getByText("Welcome guide")).toBeInTheDocument();
    expect(view.getByText("fr")).toBeInTheDocument();
  });
});
