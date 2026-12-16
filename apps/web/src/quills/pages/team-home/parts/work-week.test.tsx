import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { now, sample } from "../overview.fixture";
import { WorkWeek } from "./work-week";
it("reveals the remaining links for one day and collapses without navigating", () => {
  const view = renderComponent(
    teamElement(<WorkWeek data={sample} now={now} />),
  );
  expect(view.getAllByRole("listitem")).toHaveLength(7);
  expect(view.queryByText("Folders")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "+1 more" }));
  expect(view.getByRole("link", { name: /Folders/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts/post_2",
  );
  fireEvent.click(view.getByRole("button", { name: "Show less" }));
  expect(view.queryByText("Folders")).toBeNull();
});

it("keeps the selected day visible when expansion only changes the calendar height", () => {
  let resize = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  try {
    const view = renderComponent(
      teamElement(<WorkWeek data={sample} now={now} />),
    );
    const strip = view.getByRole("list").parentElement!;
    strip.scrollLeft = 90;
    fireEvent.click(view.getByRole("button", { name: "+1 more" }));
    resize();
    expect(strip.scrollLeft).toBe(90);
  } finally {
    vi.unstubAllGlobals();
  }
});
