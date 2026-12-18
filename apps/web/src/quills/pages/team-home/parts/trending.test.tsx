import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { Trending } from "./trending";
it("scales bars to this week's peak and shows vote losses", () => {
  const view = renderComponent(
    teamElement(
      <Trending
        items={[
          {
            postId: "one",
            title: "Imports",
            votesLast7d: 6,
            votesPrevious7d: 8,
          },
          {
            postId: "two",
            title: "Exports",
            votesLast7d: 2,
            votesPrevious7d: 1,
          },
        ]}
      />,
    ),
  );
  expect(view.getByText("-2")).toBeVisible();
  expect(view.getByText("+1")).toBeVisible();
  const bars = view.container.querySelectorAll('[data-slot="progress"]');
  expect(bars[1]).toHaveAttribute("aria-valuemax", "6");
  expect(bars[1]).toHaveAttribute("aria-valuenow", "2");
});
