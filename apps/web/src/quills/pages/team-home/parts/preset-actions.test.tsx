import { describe, expect, it, vi } from "vite-plus/test";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { PresetActions } from "./preset-actions";

describe("PresetActions", () => {
  it("calls onChoose with solo_founder or full when clicked", () => {
    const onChoose = vi.fn();
    renderComponent(
      <PresetActions
        activePreset="solo_founder"
        loading={false}
        onChoose={onChoose}
      />,
    );
    press("Full workspace");
    expect(onChoose).toHaveBeenCalledWith("full");
    press("Solo founder");
    expect(onChoose).toHaveBeenCalledWith("solo_founder");
  });
});
