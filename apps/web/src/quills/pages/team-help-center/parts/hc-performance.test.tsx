import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcPerformance } from "./hc-performance";
it("opens the relevant article's feedback and distinguishes zero votes", () => {
  const inspect = vi.fn();
  const article = {
    status: "published" as const,
    id: "a1",
    slug: "billing",
    title: "Billing",
    categoryName: "FAQ",
    viewCount: 7,
    helpfulCount: 2,
    notHelpfulCount: 1,
  };
  const view = renderComponent(
    <HcPerformance
      inspect={inspect}
      articles={[
        article,
        {
          ...article,
          id: "a2",
          title: "Help",
          helpfulCount: 0,
          notHelpfulCount: 0,
        },
      ]}
    />,
  );
  expect(view.getByText("67% helpful")).toBeInTheDocument();
  expect(view.getByText("No votes")).toBeInTheDocument();
  fireEvent.click(view.getByRole("button", { name: "See reasons" }));
  expect(inspect).toHaveBeenCalledWith(article);
});
