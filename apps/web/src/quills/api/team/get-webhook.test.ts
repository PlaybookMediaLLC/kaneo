import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getWebhook } from "./get-webhook";
import { getWebhookFixture } from "./get-webhook.fixture";
describe("getWebhook", () => {
  describeOperationContract({
    operationId: "getQuillsWebhook",
    operation: getWebhook,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    response: getWebhookFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/webhooks/webhook-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
