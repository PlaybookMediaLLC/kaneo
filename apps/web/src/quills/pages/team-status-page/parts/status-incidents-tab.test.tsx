import { describe, expect, it } from "vite-plus/test";
import { getStatusSummaryFixture } from "../../../api/team/get-status-summary.fixture";
import { getStatusUptimeFixture } from "../../../api/team/get-status-uptime.fixture";
import { listStatusComponentsFixture } from "../../../api/team/list-status-components.fixture";
import { listStatusIncidentsFixture } from "../../../api/team/list-status-incidents.fixture";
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

import { StatusIncidentsTab } from "./status-incidents-tab";

describe("StatusIncidentsTab", () => {
  it("loads live summary and incidents", async () => {
    const api = mockApi();
    const incFixture = listStatusIncidentsFixture.ok();
    api.reply(getStatusSummaryFixture.ok());
    api.reply(incFixture);
    api.reply(listStatusComponentsFixture.ok());
    api.reply(listStatusTemplatesFixture.ok());
    api.reply(getStatusUptimeFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <StatusIncidentsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    if (incFixture.incidents[0]) {
      expect(
        await view.findByText(incFixture.incidents[0].title),
      ).toBeInTheDocument();
    }
  });
});
