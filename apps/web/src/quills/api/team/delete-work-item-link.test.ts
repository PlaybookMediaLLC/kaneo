import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteWorkItemLink } from "./delete-work-item-link";
import { deleteWorkItemLinkFixture } from "./delete-work-item-link.fixture";
describe("deleteWorkItemLink", () => {
  describeOperationContract({
    operationId: "deleteQuillsWorkItemLink",
    operation: deleteWorkItemLink,
    request: {
      param: { workspaceId: "workspace_test_1", linkId: "link-id_test_1" },
    },
    response: deleteWorkItemLinkFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/work-item-links/link-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
