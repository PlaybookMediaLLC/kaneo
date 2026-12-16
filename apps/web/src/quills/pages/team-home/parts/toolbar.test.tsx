import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { preset } from "../layout";
import { Toolbar } from "./toolbar";
it("matches the workspace greeting and local calendar day", () => {
  const view = renderComponent(
    teamElement(
      <Toolbar
        layout={preset("general")}
        save={vi.fn()}
        now={new Date(2026, 11, 16, 12).getTime()}
      />,
    ),
  );
  expect(view.getByText("Wednesday, December 16")).toBeVisible();
  expect(view.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Good afternoon",
  );
});
