import { describe, expect, it } from "vite-plus/test";
import { getStatusSettingsFixture } from "../../../api/team/get-status-settings.fixture";
import { mockApi } from "../../../test/mock-api";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

import { StatusSettingsTab } from "./status-settings-tab";

describe("StatusSettingsTab", () => {
  it("loads status page settings", async () => {
    const api = mockApi();
    api.reply(getStatusSettingsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <StatusSettingsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/Status page settings/i)).toBeInTheDocument();
  });
});
