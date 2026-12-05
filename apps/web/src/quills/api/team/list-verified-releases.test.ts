import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { listVerifiedReleases } from "./list-verified-releases";
import { listVerifiedReleasesFixture } from "./list-verified-releases.fixture";
describe("listVerifiedReleases", () => {
  describeOperationContract({
    operationId: "listQuillsVerifiedReleases",
    operation: listVerifiedReleases,
    request: { param: { workspaceId: "workspace_test_1" } },
    response: listVerifiedReleasesFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/releases",
    statuses: [401, 403, 429],
  });
});
