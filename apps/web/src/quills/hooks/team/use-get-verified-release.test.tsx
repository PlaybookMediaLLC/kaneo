import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getVerifiedReleaseFixture } from "../../api/team/get-verified-release.fixture";
import { useGetVerifiedRelease } from "./use-get-verified-release";
describe("useGetVerifiedRelease", () => {
  describeHookContract({
    kind: "query",
    hook: useGetVerifiedRelease,
    operationId: "getQuillsVerifiedRelease",
    request: {
      param: {
        workspaceId: "workspace_test_1",
        releaseId: "release-id_test_1",
      },
    },
    emptyRequest: {
      param: { workspaceId: "", releaseId: "release-id_test_1" },
    },
    response: getVerifiedReleaseFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
