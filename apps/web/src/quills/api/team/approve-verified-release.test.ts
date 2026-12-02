import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { approveVerifiedRelease } from "./approve-verified-release";
import { approveVerifiedReleaseFixture } from "./approve-verified-release.fixture";
describe("approveVerifiedRelease", () => {
  describeOperationContract({
    operationId: "approveQuillsVerifiedRelease",
    operation: approveVerifiedRelease,
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: {},
    },
    response: approveVerifiedReleaseFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/releases/release-id_test_1/approve",
    statuses: [401, 403, 404, 409, 429],
  });
});
