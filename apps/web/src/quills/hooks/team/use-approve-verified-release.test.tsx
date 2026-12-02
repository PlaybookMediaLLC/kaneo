import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { approveVerifiedReleaseFixture } from "../../api/team/approve-verified-release.fixture";
import { useApproveVerifiedRelease } from "./use-approve-verified-release";
describe("useApproveVerifiedRelease", () => {
  describeHookContract({
    kind: "mutation",
    hook: useApproveVerifiedRelease,
    operationId: "approveQuillsVerifiedRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
      json: {},
    },
    response: approveVerifiedReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listVerifiedReleases",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getVerifiedRelease",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getTeamCounts",
      ),
    ],
  });
});
