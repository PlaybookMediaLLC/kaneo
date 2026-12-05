import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { getVerifiedRelease } from "./get-verified-release";
import { getVerifiedReleaseFixture } from "./get-verified-release.fixture";
describe("getVerifiedRelease", () => {
  describeOperationContract({
    operationId: "getQuillsVerifiedRelease",
    operation: getVerifiedRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    response: getVerifiedReleaseFixture.ok(),
    method: "get",
    path: "/api/quills/workspace_test_1/releases/release-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
