import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listStatusTemplates } from "./list-status-templates";
import { listStatusTemplatesFixture } from "./list-status-templates.fixture";
describe("listStatusTemplates", () => {
  describeOperationContract({
    operationId: "listQuillsStatusTemplates",
    operation: listStatusTemplates,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listStatusTemplatesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/status/templates",
    statuses: [401, 403, 429],
  });
});
