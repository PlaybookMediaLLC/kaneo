import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcInsightsTables } from "./hc-insights-tables";

describe("HcInsightsTables", () => {
  it("renders search terms and article analytics tables", () => {
    const view = renderComponent(
      <HcInsightsTables
        terms={[
          {
            term: "password",
            normalizedQuery: "password",
            searches: 12,
            zeroResultSearches: 1,
            lastSearchedAt: "2026-11-30T16:04:11.000Z",
          },
        ]}
        articles={[]}
      />,
    );
    expect(view.getByText("password")).toBeInTheDocument();
  });
});
