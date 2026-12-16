import { it, expect } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { RuleStatus } from "./rule-status";
it("names every status without relying on color", () => {
  const view = renderComponent(<RuleStatus status="draft" />);
  expect(view.getByText("Draft")).toBeVisible();
  view.rerender(<RuleStatus status="live" />);
  expect(view.getByText("Live")).toBeVisible();
  view.rerender(<RuleStatus status="paused" />);
  expect(view.getByText("Paused")).toBeVisible();
});
