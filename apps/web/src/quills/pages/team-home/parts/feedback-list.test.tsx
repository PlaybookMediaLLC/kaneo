import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { entry, sample, now } from "../overview.fixture";
import { FeedbackList } from "./feedback-list";
it("sorts weekly votes numerically in both directions", () => {
  const feedback = {
    ...sample.feedback,
    review: [
      entry,
      { ...entry, id: "post_22", title: "Pinned filters", votesLast7d: 12 },
    ],
  };
  const view = renderComponent(
    teamElement(
      <FeedbackList
        feedback={feedback}
        status={{ progress: 0 }}
        preview={vi.fn()}
        refresh={vi.fn()}
        now={now}
      />,
    ),
  );
  const sort = view.getByRole("button", { name: "7-day votes" });
  fireEvent.click(sort);
  expect(view.getAllByRole("link")[1]).toHaveTextContent("Pinned filters");
  expect(sort.closest("th")).toHaveAttribute("aria-sort", "descending");
  fireEvent.click(sort);
  expect(view.getAllByRole("link")[1]).toHaveTextContent("CSV export");
});
