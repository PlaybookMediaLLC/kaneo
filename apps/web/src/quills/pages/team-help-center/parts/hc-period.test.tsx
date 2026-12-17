import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { press } from "../../../test/actions";
import { HcPeriod } from "./hc-period";
it("shows the current period and disables export before data arrives", () => {
  const setDays = vi.fn();
  const v = renderComponent(
    <HcPeriod
      days="30"
      unanswered={false}
      least={false}
      setDays={setDays}
      setUnanswered={vi.fn()}
      setLeast={vi.fn()}
    />,
  );
  expect(v.getByRole("button", { name: "30 days" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(v.getByRole("button", { name: /Export/ })).toBeDisabled();
  press("7 days");
  expect(setDays).toHaveBeenCalledWith("7");
});
