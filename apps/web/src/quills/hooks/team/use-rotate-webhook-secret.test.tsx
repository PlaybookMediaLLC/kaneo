import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { rotateWebhookSecretFixture } from "../../api/team/rotate-webhook-secret.fixture";
import { useRotateWebhookSecret } from "./use-rotate-webhook-secret";
describe("useRotateWebhookSecret", () => {
  describeHookContract({
    kind: "mutation",
    hook: useRotateWebhookSecret,
    operationId: "rotateQuillsWebhookSecret",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        webhookId: "webhook-id_test_1",
      },
    },
    response: rotateWebhookSecretFixture.ok(),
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
