import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterReviewQueueFixture } from "../../../api/team/list-help-center-review-queue.fixture";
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

import { HcFreshnessTab } from "./hc-freshness-tab";

describe("HcFreshnessTab", () => {
  it("loads the freshness review queue", async () => {
    const api = mockApi();
    const fixture = listHelpCenterReviewQueueFixture.ok();
    api.reply(fixture);
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcFreshnessTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    if (fixture.items[0]) {
      expect(await view.findByText(fixture.items[0].title)).toBeInTheDocument();
    }
  });
});
