import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { listWebhooksFixture } from "../../api/team/list-webhooks.fixture";
import { useListWebhooks } from "./use-list-webhooks";
describe("useListWebhooks", () => {
  describeHookContract({
    kind: "query",
    hook: useListWebhooks,
    operationId: "listQuillsWebhooks",
    request: { param: { workspaceId: "workspace_test_1" } },
    emptyRequest: { param: { workspaceId: "" } },
    response: listWebhooksFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
