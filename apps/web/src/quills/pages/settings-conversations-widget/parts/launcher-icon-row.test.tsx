import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createSettingsUploadFixture } from "../../../api/team/create-settings-upload.fixture";
import { saveWidgetIconKeyFixture } from "../../../api/team/save-widget-icon-key.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { toast } from "../../../ui/upstream";
import { LauncherIconRow } from "./launcher-icon-row";

const teamValue = {
  workspaceId: "workspace_1",
  viewer: { kind: "user" as const, id: "user_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
    commentInternal: true,
  },
};

describe("LauncherIconRow", () => {
  it("uploads a raster PNG icon and rejects SVG files", async () => {
    const api = mockApi();
    api.reply(
      createSettingsUploadFixture.ok({
        key: "icons/launcher.png",
        uploadUrl: "https://storage.test/put-icon",
        headers: { "Content-Type": "image/png" },
      }),
    );
    api.reply({});
    api.reply(saveWidgetIconKeyFixture.ok({ changed: true }));

    const errorSpy = vi.spyOn(toast, "error");
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <LauncherIconRow workspaceId="workspace_1" iconUrl={null} />
      </TeamRuntimeProvider>,
    );
    const input = view.container.querySelector('input[type="file"]')!;
    fireEvent.change(input, {
      target: {
        files: [new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" })],
      },
    });
    expect(errorSpy).toHaveBeenCalled();

    fireEvent.change(input, {
      target: { files: [new File(["png"], "ok.png", { type: "image/png" })] },
    });
    await waitFor(() =>
      expect(api.calls("saveQuillsWidgetIconKey")).toHaveLength(1),
    );
    expect(await api.calls("createQuillsSettingsUpload")[0]!.json()).toEqual({
      purpose: "widget_icon",
      filename: "ok.png",
      contentType: "image/png",
      size: 3,
    });
  });
});
