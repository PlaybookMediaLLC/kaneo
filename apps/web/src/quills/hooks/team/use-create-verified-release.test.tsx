import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createVerifiedReleaseFixture } from "../../api/team/create-verified-release.fixture";
import { useCreateVerifiedRelease } from "./use-create-verified-release";
describe("useCreateVerifiedRelease", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateVerifiedRelease,
    operationId: "createQuillsVerifiedRelease",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { version: "value" },
    },
    response: createVerifiedReleaseFixture.ok(),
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
        "getTeamCounts",
      ),
    ],
  });
});
