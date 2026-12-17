import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateWebhook } from "./update-webhook";
import { updateWebhookFixture } from "./update-webhook.fixture";
describe("updateWebhook", () => {
  describeOperationContract({
    operationId: "updateQuillsWebhook",
    operation: updateWebhook,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
      json: {},
    },
    response: updateWebhookFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/webhooks/webhook-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
