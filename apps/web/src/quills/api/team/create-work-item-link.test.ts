import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createWorkItemLink } from "./create-work-item-link";
import { createWorkItemLinkFixture } from "./create-work-item-link.fixture";
describe("createWorkItemLink", () => {
  describeOperationContract({
    operationId: "createQuillsWorkItemLink",
    operation: createWorkItemLink,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: {
        sourceType: "post",
        sourceId: "source_id_test_1",
        targetType: "post",
        targetId: "target_id_test_1",
      },
    },
    response: createWorkItemLinkFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/work-item-links",
    statuses: [400, 401, 403, 404, 429],
  });
});
