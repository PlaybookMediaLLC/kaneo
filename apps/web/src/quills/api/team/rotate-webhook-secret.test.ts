import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { rotateWebhookSecret } from "./rotate-webhook-secret";
import { rotateWebhookSecretFixture } from "./rotate-webhook-secret.fixture";
describe("rotateWebhookSecret", () => {
  describeOperationContract({
    operationId: "rotateQuillsWebhookSecret",
    operation: rotateWebhookSecret,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    response: rotateWebhookSecretFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/webhooks/webhook-id_test_1/rotate",
    statuses: [401, 403, 404, 409, 429],
  });
});
