import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listAssistantReleases } from "./list-assistant-releases";
import { listAssistantReleasesFixture } from "./list-assistant-releases.fixture";
describe("listAssistantReleases", () => {
  describeOperationContract({
    operationId: "listQuillsAssistantReleases",
    operation: listAssistantReleases,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listAssistantReleasesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/assistant/releases",
    statuses: [401, 403, 429],
  });
});
