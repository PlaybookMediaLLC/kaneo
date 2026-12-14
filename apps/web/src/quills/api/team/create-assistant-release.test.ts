import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createAssistantRelease } from "./create-assistant-release";
import { createAssistantReleaseFixture } from "./create-assistant-release.fixture";
describe("createAssistantRelease", () => {
  describeOperationContract({
    operationId: "createQuillsAssistantRelease",
    operation: createAssistantRelease,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { name: "value" },
    },
    response: createAssistantReleaseFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/releases",
    statuses: [401, 403, 409, 429],
  });
});
