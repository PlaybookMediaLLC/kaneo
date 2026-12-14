import { describe, expect, it } from "vite-plus/test";
import { listStatusSubscribersFixture } from "../../../api/team/list-status-subscribers.fixture";
import { listStatusTemplatesFixture } from "../../../api/team/list-status-templates.fixture";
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

import { StatusSubscribersTab } from "./status-subscribers-tab";

describe("StatusSubscribersTab", () => {
  it("loads templates and subscribers", async () => {
    const api = mockApi();
    api.reply(listStatusTemplatesFixture.ok());
    api.reply(listStatusSubscribersFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <StatusSubscribersTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/Export CSV/i)).toBeInTheDocument();
  });
});
