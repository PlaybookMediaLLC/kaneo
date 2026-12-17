import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SnoozePicker } from "./snooze-picker";

const now = new Date(2031, 2, 6, 12, 30);
afterEach(() => vi.useRealTimers());

function setup(disabled = false) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  const onSelect = vi.fn();
  const onClose = vi.fn();
  const view = renderComponent(
    <SnoozePicker disabled={disabled} onSelect={onSelect} onClose={onClose} />,
  );
  return { view, onSelect, onClose };
}

it("rejects past dates and previews the last typed future time before submitting", async () => {
  const { view, onSelect, onClose } = setup();
  const custom = view.getByLabelText("Pick a date and time");
  const typed = view.getByLabelText(/Try “mon 9am”/);
  fireEvent.change(custom, { target: { value: "2030-01-01T12:00" } });
  expect(view.getByRole("alert")).toHaveTextContent(/valid time in the future/);
  expect(custom).toHaveAttribute("aria-invalid", "true");
  expect(view.queryByRole("button", { name: /Snooze until/ })).toBeNull();
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.change(typed, { target: { value: "in 3 days" } });
  expect(custom).toHaveValue("");
  expect(view.queryByRole("alert")).toBeNull();
  const future = new Date(2031, 2, 9, 12, 30);
  const submit = view.getByRole("button", { name: /Snooze until/ });
  expect(submit).toHaveTextContent(
    future.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }),
  );
  fireEvent.click(submit);
  await waitFor(() =>
    expect(onSelect).toHaveBeenCalledWith(future.toISOString()),
  );
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("rechecks the time at submission when the dialog has been left open", async () => {
  const { view, onSelect, onClose } = setup();
  const custom = view.getByLabelText("Pick a date and time");
  fireEvent.change(custom, { target: { value: "2031-03-06T12:31" } });
  vi.setSystemTime(new Date(2031, 2, 6, 12, 32));
  fireEvent.click(view.getByRole("button", { name: /Snooze until/ }));
  expect(await view.findByRole("alert")).toHaveTextContent(/future/);
  expect(onSelect).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

it("keeps presets and both custom inputs disabled while a mutation is pending", () => {
  const { view, onSelect } = setup(true);
  expect(view.getByLabelText(/Try “mon 9am”/)).toBeDisabled();
  expect(view.getByLabelText("Pick a date and time")).toBeDisabled();
  expect(view.getByRole("button", { name: "Until they reply" })).toBeDisabled();
  expect(view.getByRole("button", { name: /Tomorrow morning/ })).toBeDisabled();
  expect(onSelect).not.toHaveBeenCalled();
});
