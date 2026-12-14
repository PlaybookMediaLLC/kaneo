import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getStatusSettingsFixture } from "../../../api/team/get-status-settings.fixture";
import { renderComponent } from "../../../test/render";
import { StatusSettingsCard } from "./status-settings-card";

describe("StatusSettingsCard", () => {
  it("saves status page settings", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <StatusSettingsCard
        settings={getStatusSettingsFixture.ok()}
        busy={false}
        onSave={onSave}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /^Save$/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
