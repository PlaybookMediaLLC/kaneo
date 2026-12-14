import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createHelpCenterSearchSynonym } from "./create-help-center-search-synonym";
import { createHelpCenterSearchSynonymFixture } from "./create-help-center-search-synonym.fixture";
describe("createHelpCenterSearchSynonym", () => {
  describeOperationContract({
    operationId: "createQuillsHelpCenterSearchSynonym",
    operation: createHelpCenterSearchSynonym,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { term: "value", synonyms: [] },
    },
    response: createHelpCenterSearchSynonymFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/help-center/search-synonyms",
    statuses: [401, 403, 429],
  });
});
