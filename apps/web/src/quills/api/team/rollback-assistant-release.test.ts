import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { rollbackAssistantRelease } from "./rollback-assistant-release";
import { rollbackAssistantReleaseFixture } from "./rollback-assistant-release.fixture";
describe("rollbackAssistantRelease", () => {
  describeOperationContract({
    operationId: "rollbackQuillsAssistantRelease",
    operation: rollbackAssistantRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: {},
    },
    response: rollbackAssistantReleaseFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/releases/release-id_test_1/rollback",
    statuses: [401, 403, 404, 409, 429],
  });
});
