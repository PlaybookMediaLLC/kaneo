import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateWebhookFixture } from "../../api/team/update-webhook.fixture";
import { useUpdateWebhook } from "./use-update-webhook";
describe("useUpdateWebhook", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateWebhook,
    operationId: "updateQuillsWebhook",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
      json: {},
    },
    response: updateWebhookFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWebhooks",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getWebhook",
      ),
    ],
  });
});
