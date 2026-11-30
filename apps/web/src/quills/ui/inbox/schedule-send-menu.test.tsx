import { fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { ScheduleSendMenu } from "./schedule-send-menu";
afterEach(() => vi.useRealTimers());
it("schedules relative to the current time and refuses a past custom time", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T12:00:00Z"));
  const schedule = vi.fn();
  const view = renderComponent(<ScheduleSendMenu onSchedule={schedule} />);
  fireEvent.click(view.getByRole("button", { name: "Schedule send" }));
  fireEvent.click(await view.findByRole("menuitem", { name: "In 1 hour" }));
  expect(schedule).toHaveBeenLastCalledWith("2026-11-28T13:00:00.000Z");
  fireEvent.click(view.getByRole("button", { name: "Schedule send" }));
  fireEvent.click(
    await view.findByRole("menuitem", { name: "Pick a date and time…" }),
  );
  fireEvent.change(view.getByLabelText("Schedule send time"), {
    target: { value: "2020-01-01T12:00" },
  });
  expect(view.getByRole("button", { name: "Schedule" })).toBeDisabled();
  expect(schedule).toHaveBeenCalledOnce();
});
