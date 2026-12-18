import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { promoteAssistantRelease } from "./promote-assistant-release";
import { promoteAssistantReleaseFixture } from "./promote-assistant-release.fixture";
describe("promoteAssistantRelease", () => {
  describeOperationContract({
    operationId: "promoteQuillsAssistantRelease",
    operation: promoteAssistantRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: { targetStatus: "canary" },
    },
    response: promoteAssistantReleaseFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/releases/release-id_test_1/promote",
    statuses: [401, 403, 404, 409, 429],
  });
});
