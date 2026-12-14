import { describe, expect } from "vite-plus/test";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { TeamHelpCenterPage } from "./team-help-center-page";

describe("TeamHelpCenterPage", () => {
  describePageContract(meta, TeamHelpCenterPage, {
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
        api.reply(listHelpCenterCategoriesFixture.ok());
        api.reply(listHelpCenterArticlesFixture.ok());
      },
      assert: async (view) => {
        expect(
          await view.findByRole("tab", { name: /Translations/i }),
        ).toBeInTheDocument();
        expect(
          view.getByRole("tab", { name: /Search insights/i }),
        ).toBeInTheDocument();
        expect(
          view.getByRole("tab", { name: /Freshness/i }),
        ).toBeInTheDocument();
      },
    },
  });
});
