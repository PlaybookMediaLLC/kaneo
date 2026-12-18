import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listWebhooks } from "./list-webhooks";
import { listWebhooksFixture } from "./list-webhooks.fixture";
describe("listWebhooks", () => {
  describeOperationContract({
    operationId: "listQuillsWebhooks",
    operation: listWebhooks,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listWebhooksFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/webhooks",
    statuses: [401, 403, 429],
  });
});
