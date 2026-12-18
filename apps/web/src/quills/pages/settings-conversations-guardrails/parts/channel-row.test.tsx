import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ChannelRow } from "./channel-row";

describe("ChannelRow", () => {
  it("renders channel copy, tracks confidence edits, and submits updated values", async () => {
    const onSave = vi.fn(async () => undefined);
    const view = renderComponent(
      <ChannelRow
        config={{
          channel: "email",
          mode: "draft",
          confidenceThreshold: 0.75,
        }}
        canManage
        evalPassed
        saving={false}
        onSave={onSave}
      />,
    );

    expect(view.getByText("Email")).toBeVisible();
    expect(view.getByText("75%")).toBeVisible();
    const save = view.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();

    fireEvent.change(
      view.getByLabelText("Confidence threshold", { selector: "input" }),
      {
        target: { value: "0.88" },
      },
    );
    expect(view.getByText("88%")).toBeVisible();
    expect(save).toBeEnabled();

    fireEvent.click(save);
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        channel: "email",
        mode: "draft",
        confidenceThreshold: 0.88,
      }),
    );
  });

  it("disables controls when the viewer cannot manage settings", () => {
    const view = renderComponent(
      <ChannelRow
        config={{
          channel: "sms",
          mode: "off",
          confidenceThreshold: 0.75,
        }}
        canManage={false}
        evalPassed={false}
        saving={false}
        onSave={vi.fn(async () => undefined)}
      />,
    );

    expect(
      view.getByLabelText("Confidence threshold", { selector: "input" }),
    ).toBeDisabled();
    expect(view.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});
