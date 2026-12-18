import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteWebhookFixture } from "../../api/team/delete-webhook.fixture";
import { useDeleteWebhook } from "./use-delete-webhook";
describe("useDeleteWebhook", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteWebhook,
    operationId: "deleteQuillsWebhook",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    response: deleteWebhookFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listWebhooks",
      ),
    ],
  });
});
