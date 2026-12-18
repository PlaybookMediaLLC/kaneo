import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listHelpCenterSearchSynonyms } from "./list-help-center-search-synonyms";
import { listHelpCenterSearchSynonymsFixture } from "./list-help-center-search-synonyms.fixture";
describe("listHelpCenterSearchSynonyms", () => {
  describeOperationContract({
    operationId: "listQuillsHelpCenterSearchSynonyms",
    operation: listHelpCenterSearchSynonyms,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listHelpCenterSearchSynonymsFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/help-center/search-synonyms",
    statuses: [401, 403, 429],
  });
});
