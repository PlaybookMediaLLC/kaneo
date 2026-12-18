import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { CsatThresholdControls } from "./csat-threshold-controls";

it("patches clamped numeric thresholds on blur and toggles auto follow-up", () => {
  const onPatch = vi.fn().mockResolvedValue(undefined);
  const view = renderComponent(
    <CsatThresholdControls
      current={{
        samplingRate: 50,
        cooldownDays: 14,
        delayMinutes: 5,
        excludeTrivialUnderMessages: 2,
        lowScoreThreshold: 2,
        autoCreateFollowUpOnLow: true,
      }}
      onPatch={onPatch}
    />,
  );
  const sampling = view.getByRole("spinbutton", { name: "Sampling rate (%)" });
  fireEvent.blur(sampling, { target: { value: "150" } });
  expect(onPatch).toHaveBeenCalledWith({ samplingRate: 100 });
  fireEvent.click(
    view.getByRole("switch", {
      name: /Auto-create follow-up ticket on low CSAT/i,
    }),
  );
  expect(onPatch).toHaveBeenCalledWith({ autoCreateFollowUpOnLow: false });
});
