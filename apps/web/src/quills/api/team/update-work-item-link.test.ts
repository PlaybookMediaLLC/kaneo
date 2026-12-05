import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateWorkItemLink } from "./update-work-item-link";
import { updateWorkItemLinkFixture } from "./update-work-item-link.fixture";
describe("updateWorkItemLink", () => {
  describeOperationContract({
    operationId: "updateQuillsWorkItemLink",
    operation: updateWorkItemLink,
    request: {
      param: { workspaceId: "workspace_test_1", linkId: "link-id_test_1" },
      json: {},
    },
    response: updateWorkItemLinkFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/work-item-links/link-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
