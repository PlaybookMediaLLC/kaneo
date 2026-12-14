import { describe, expect, it } from "vite-plus/test";
import { listStatusComponentsFixture } from "../../../api/team/list-status-components.fixture";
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

import { StatusComponentsTab } from "./status-components-tab";

describe("StatusComponentsTab", () => {
  it("loads status component groups and components", async () => {
    const api = mockApi();
    const fixture = listStatusComponentsFixture.ok();
    api.reply(fixture);
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <StatusComponentsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    const groupName = fixture.groups[0]?.name;
    if (groupName) {
      expect(await view.findByText(groupName)).toBeInTheDocument();
    }
  });
});
