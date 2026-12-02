import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWorkItemLinks } from "./list-work-item-links";
import { listWorkItemLinksFixture } from "./list-work-item-links.fixture";
describe("listWorkItemLinks", () => {
  describeOperationContract({
    operationId: "listQuillsWorkItemLinks",
    operation: listWorkItemLinks,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listWorkItemLinksFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/work-item-links",
    statuses: [400, 401, 403, 429],
  });
});
