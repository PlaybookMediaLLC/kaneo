import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { diffAssistantRelease } from "./diff-assistant-release";
import { diffAssistantReleaseFixture } from "./diff-assistant-release.fixture";
describe("diffAssistantRelease", () => {
  describeOperationContract({
    operationId: "diffQuillsAssistantRelease",
    operation: diffAssistantRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    response: diffAssistantReleaseFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/releases/release-id_test_1/diff",
    statuses: [401, 403, 404, 429],
  });
});
