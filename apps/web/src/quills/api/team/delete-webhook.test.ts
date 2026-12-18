import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteWebhook } from "./delete-webhook";
import { deleteWebhookFixture } from "./delete-webhook.fixture";
describe("deleteWebhook", () => {
  describeOperationContract({
    operationId: "deleteQuillsWebhook",
    operation: deleteWebhook,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    response: deleteWebhookFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/webhooks/webhook-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
