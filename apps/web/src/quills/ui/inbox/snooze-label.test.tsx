import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SnoozeLabel } from "./snooze-label";

it("renders a locale-aware time for timed snoozes and no timestamp for reply-only snoozes", () => {
  const until = "2039-04-05T12:30:00.000Z";
  const view = renderComponent(<SnoozeLabel until={until} />);
  const time = view.getByText(/Snoozed until/).closest("time");
  expect(time).toHaveAttribute("datetime", until);
  expect(time).toHaveTextContent(
    new Date(until).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  );
  view.rerender(<SnoozeLabel until={null} />);
  expect(view.getByText("Snoozed until they reply")).toBeVisible();
  expect(view.container.querySelector("time")).toBeNull();
});
