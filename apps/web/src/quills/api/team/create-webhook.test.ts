import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createWebhook } from "./create-webhook";
import { createWebhookFixture } from "./create-webhook.fixture";
describe("createWebhook", () => {
  describeOperationContract({
    operationId: "createQuillsWebhook",
    operation: createWebhook,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { url: "value", events: [] },
    },
    response: createWebhookFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/webhooks",
    statuses: [401, 403, 404, 409, 429],
  });
});
