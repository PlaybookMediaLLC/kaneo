import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getWebhookFixture } from "../../api/team/get-webhook.fixture";
import { useGetWebhook } from "./use-get-webhook";
describe("useGetWebhook", () => {
  describeHookContract({
    kind: "query",
    hook: useGetWebhook,
    operationId: "getQuillsWebhook",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", webhookId: "webhook-id_test_1" },
    },
    response: getWebhookFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
