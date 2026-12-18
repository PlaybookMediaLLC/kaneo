import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterSearchTerms } from "./list-help-center-search-terms";
import { listHelpCenterSearchTermsFixture } from "./list-help-center-search-terms.fixture";
describe("listHelpCenterSearchTerms", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterSearchTerms",
    operation: listHelpCenterSearchTerms,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterSearchTermsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/analytics/search-terms",
    statuses: [401, 403, 429],
  });
});
