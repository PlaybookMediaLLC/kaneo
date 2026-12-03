import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createVerifiedRelease } from "./create-verified-release";
import { createVerifiedReleaseFixture } from "./create-verified-release.fixture";
describe("createVerifiedRelease", () => {
  describeOperationContract({
    operationId: "createQuillsVerifiedRelease",
    operation: createVerifiedRelease,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { version: "value" },
    },
    response: createVerifiedReleaseFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/releases/verify",
    statuses: [401, 403, 404, 429],
  });
});
