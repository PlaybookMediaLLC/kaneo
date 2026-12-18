import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { importStatusSubscribers } from "./import-status-subscribers";
import { importStatusSubscribersFixture } from "./import-status-subscribers.fixture";
describe("importStatusSubscribers", () => {
  describeOperationContract({
    operationId: "importQuillsStatusSubscribers",
    operation: importStatusSubscribers,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { emails: [] },
    },
    response: importStatusSubscribersFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/status/subscribers/import",
    statuses: [401, 403, 429],
  });
});
