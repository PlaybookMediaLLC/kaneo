import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteHelpCenterSearchSynonym } from "./delete-help-center-search-synonym";
import { deleteHelpCenterSearchSynonymFixture } from "./delete-help-center-search-synonym.fixture";
describe("deleteHelpCenterSearchSynonym", () => {
  describeOperationContract({
    operationId: "deleteQuillsHelpCenterSearchSynonym",
    operation: deleteHelpCenterSearchSynonym,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        synonymId: "synonym-id_test_1",
      },
    },
    response: deleteHelpCenterSearchSynonymFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/help-center/search-synonyms/synonym-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
