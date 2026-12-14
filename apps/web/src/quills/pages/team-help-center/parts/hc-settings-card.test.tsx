import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterSettingsFixture } from "../../../api/team/get-help-center-settings.fixture";
import { renderComponent } from "../../../test/render";
import { HcSettingsCard } from "./hc-settings-card";

describe("HcSettingsCard", () => {
  it("submits updated settings values", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <HcSettingsCard
        settings={getHelpCenterSettingsFixture.ok()}
        busy={false}
        onSave={onSave}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /^Save$/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
