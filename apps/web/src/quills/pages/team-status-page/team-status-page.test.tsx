import { describe, expect } from "vite-plus/test";
import { getStatusSummaryFixture } from "../../api/team/get-status-summary.fixture";
import { getStatusUptimeFixture } from "../../api/team/get-status-uptime.fixture";
import { listStatusComponentsFixture } from "../../api/team/list-status-components.fixture";
import { listStatusIncidentsFixture } from "../../api/team/list-status-incidents.fixture";
import { listStatusTemplatesFixture } from "../../api/team/list-status-templates.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { TeamStatusPage } from "./team-status-page";

describe("TeamStatusPage", () => {
  describePageContract(meta, TeamStatusPage, {
    loading: {
      prepare: () => {
        mockApi().defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        mockApi().fail();
      },
    },
    ready: {
      prepare: () => {
        const api = mockApi();
        api.reply(getStatusSummaryFixture.ok());
        api.reply(listStatusIncidentsFixture.ok());
        api.reply(listStatusComponentsFixture.ok());
        api.reply(listStatusTemplatesFixture.ok());
        api.reply(getStatusUptimeFixture.ok());
      },
      assert: async (view) => {
        expect(
          await view.findByRole("tab", { name: /Components & groups/i }),
        ).toBeInTheDocument();
        expect(
          view.getByRole("tab", { name: /Templates & subscribers/i }),
        ).toBeInTheDocument();
      },
    },
  });
});
