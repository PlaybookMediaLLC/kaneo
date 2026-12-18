import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { SetupProgress } from "./setup-progress";
it("exposes progress and expands with a named button", () => {
  const toggle = vi.fn();
  const view = renderComponent(
    teamElement(
      <SetupProgress
        done={1}
        total={4}
        collapsed
        toggle={toggle}
        dismiss={vi.fn()}
      />,
    ),
  );
  expect(view.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(view.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "4");
  const trigger = view.getByRole("button", {
    name: "Set up your support desk",
  });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  expect(toggle).toHaveBeenCalledTimes(1);
});
