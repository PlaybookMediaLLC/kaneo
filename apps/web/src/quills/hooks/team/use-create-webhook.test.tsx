import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createWebhookFixture } from "../../api/team/create-webhook.fixture";
import { useCreateWebhook } from "./use-create-webhook";
describe("useCreateWebhook", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateWebhook,
    operationId: "createQuillsWebhook",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { url: "value", events: [] },
    },
    response: createWebhookFixture.ok(),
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
