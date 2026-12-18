import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getAssistantRelease } from "./get-assistant-release";
import { getAssistantReleaseFixture } from "./get-assistant-release.fixture";
describe("getAssistantRelease", () => {
  describeOperationContract({
    operationId: "getQuillsAssistantRelease",
    operation: getAssistantRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    response: getAssistantReleaseFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/releases/release-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
